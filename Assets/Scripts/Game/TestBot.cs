using System;
using System.Text;
using Networking;
using UnityEngine;

namespace Game
{
    /// <summary>
    /// Multiplayer test helper, off unless started with one of these
    /// command-line options (nothing changes in normal play):
    ///   -bot       fake input: walks in circles, sprints, crouches, jumps
    ///              and switches hotbar items, so many clients can be
    ///              tested on one machine without anyone at the keyboard
    ///              (capped at 30 FPS); add -bot-nojump to leave out jumps;
    ///   -observe   stands still and keeps turning towards the other
    ///              players (for watching / screenshots of them);
    ///   -statslog  writes FPS, players, RTT, corrections, traffic and the
    ///              number of errors to the log every 5 seconds;
    ///   -netstats  shows the network overlay (F3) from the start.
    /// With -bot or -observe the window keeps the size given by
    /// -screen-width / -screen-height / -screen-fullscreen 0.
    /// Example: ForgedRusted.exe -connect 127.0.0.1 -bot -statslog
    /// </summary>
    public sealed class TestBot : MonoBehaviour
    {
        private const float StatsInterval = 5f;
        private const float CycleSeconds = 12f;

        /// <summary>True when the local player is driven by this class (-bot or -observe).</summary>
        public static bool Active { get; private set; }

        public static bool Observer { get; private set; }

        public static Vector2 Move { get; private set; }
        public static bool Sprint { get; private set; }
        public static bool Crouch { get; private set; }
        public static bool JumpHeld { get; private set; }

        /// <summary>True on the frame the bot presses jump.</summary>
        public static bool JumpPressed { get; private set; }

        /// <summary>Degrees per second to turn (bots), ignored by observers.</summary>
        public static float YawSpeed { get; private set; }

        public static float Pitch { get; private set; }

        /// <summary>Hotbar slot the bot wants, -1 for no preference.</summary>
        public static int WantedSlot { get; private set; } = -1;

        private bool _statsLog;
        private bool _netStats;
        private bool _noJump;
        private System.Random _random;
        private float _cycleOffset;
        private float _turnDirection;
        private float _nextJump;
        private float _nextSlot;

        private float _statsTimer;
        private int _frames;
        private float _worstFrame;
        private int _errors;
        private int _warnings;
        private string _lastError;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetStatics()
        {
            Active = Observer = false;
            Move = Vector2.zero;
            Sprint = Crouch = JumpHeld = JumpPressed = false;
            YawSpeed = Pitch = 0f;
            WantedSlot = -1;
        }

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void InstallFromCommandLine()
        {
            string[] args = Environment.GetCommandLineArgs();
            bool bot = HasArg(args, "-bot");
            bool observe = HasArg(args, "-observe");
            bool statsLog = HasArg(args, "-statslog");
            bool netStats = HasArg(args, "-netstats");

            if (!bot && !observe && !statsLog && !netStats)
                return;

            var go = new GameObject("Test Bot");
            DontDestroyOnLoad(go);

            var testBot = go.AddComponent<TestBot>();
            testBot._statsLog = statsLog;
            testBot._netStats = netStats;
            testBot._noJump = HasArg(args, "-bot-nojump");

            Active = bot || observe;
            Observer = observe;

            Debug.Log($"TestBot: bot={bot} observe={observe} statslog={statsLog} netstats={netStats}");
        }

        private void Awake()
        {
            int seed = Environment.TickCount ^ System.Diagnostics.Process.GetCurrentProcess().Id;
            _random = new System.Random(seed);
            _cycleOffset = (float)_random.NextDouble() * CycleSeconds;
            _turnDirection = _random.Next(2) == 0 ? -1f : 1f;
            _nextJump = 2f + (float)_random.NextDouble() * 2f;
            _nextSlot = 1f + (float)_random.NextDouble() * 2f;

            Application.logMessageReceived += OnLog;
        }

        private System.Collections.IEnumerator Start()
        {
            if (!Active)
                yield break;

            // The game's own display settings are applied at startup and
            // would make every test window fullscreen; put back the size
            // from the command line once they have run.
            string[] args = Environment.GetCommandLineArgs();
            if (!int.TryParse(GetArgValue(args, "-screen-width"), out int width) ||
                !int.TryParse(GetArgValue(args, "-screen-height"), out int height))
            {
                yield break;
            }

            yield return null;
            yield return null;
            Screen.SetResolution(width, height, FullScreenMode.Windowed);
        }

        private void OnDestroy()
        {
            Application.logMessageReceived -= OnLog;
        }

        private static string GetArgValue(string[] args, string name)
        {
            for (int i = 0; i < args.Length - 1; i++)
            {
                if (string.Equals(args[i], name, StringComparison.OrdinalIgnoreCase))
                    return args[i + 1];
            }

            return null;
        }

        private void OnLog(string message, string stackTrace, LogType type)
        {
            if (type == LogType.Error || type == LogType.Exception || type == LogType.Assert)
            {
                _errors++;
                _lastError = message.Length > 160 ? message.Substring(0, 160) : message;
            }
            else if (type == LogType.Warning)
            {
                _warnings++;
            }
        }

        private void Update()
        {
            JumpPressed = false;

            if (Active && !Observer)
            {
                // Many bots share one machine: keep each one light.
                QualitySettings.vSyncCount = 0;
                Application.targetFrameRate = 30;
                DriveBot();
            }
            else if (Observer)
                DriveObserver();

            if (_netStats)
                ShowOverlay();

            if (_statsLog)
                TrackStats();
        }

        private void DriveBot()
        {
            float t = Time.time;
            float cycle = (t + _cycleOffset) % CycleSeconds;

            // 0-1 s stand still, then walk in a circle (turning while
            // walking keeps every bot near where it spawned).
            bool standing = cycle < 1f;
            Move = standing ? Vector2.zero : new Vector2(0f, 1f);
            YawSpeed = standing ? 0f : 45f * _turnDirection;
            Sprint = cycle >= 4f && cycle < 7f;
            Crouch = cycle >= 8f && cycle < 10f;
            Pitch = 0f;

            if (t >= _nextJump && !_noJump)
            {
                _nextJump = t + 1.5f + (float)_random.NextDouble() * 2f;
                JumpPressed = true;
            }

            JumpHeld = !_noJump && t < _nextJump - 1.2f;

            if (t >= _nextSlot)
            {
                _nextSlot = t + 2f + (float)_random.NextDouble() * 2f;
                WantedSlot = _random.Next(0, 9);
            }
        }

        private void DriveObserver()
        {
            Move = Vector2.zero;
            Sprint = Crouch = JumpHeld = false;
            YawSpeed = 0f;
            Pitch = 8f;
        }

        /// <summary>Yaw that faces the middle of the other players (observers), or null.</summary>
        public static float? ObserverYaw(Transform self)
        {
            if (!Observer || self == null)
                return null;

            Vector3 sum = Vector3.zero;
            int count = 0;

            foreach (CharacterMotor motor in FindObjectsByType<CharacterMotor>())
            {
                if (motor == null || motor.transform == self)
                    continue;

                sum += motor.transform.position;
                count++;
            }

            if (count == 0)
                return null;

            Vector3 direction = sum / count - self.position;
            direction.y = 0f;

            if (direction.sqrMagnitude < 0.01f)
                return null;

            return Mathf.Atan2(direction.x, direction.z) * Mathf.Rad2Deg;
        }

        private void ShowOverlay()
        {
            NetworkDebugOverlay overlay = FindAnyObjectByType<NetworkDebugOverlay>();
            if (overlay != null && !overlay.Visible)
                overlay.Visible = true;
        }

        private void TrackStats()
        {
            float dt = Time.unscaledDeltaTime;
            _frames++;
            _worstFrame = Mathf.Max(_worstFrame, dt);
            _statsTimer += dt;

            if (_statsTimer < StatsInterval)
                return;

            NetworkRuntime runtime = NetworkRuntime.Current;
            int players = FindObjectsByType<CharacterMotor>().Length;

            var line = new StringBuilder();
            line.Append($"STATS t={Time.realtimeSinceStartup:0} ");
            line.Append($"role={(runtime == null || !runtime.IsRunning ? "none" : runtime.RunsServer ? "host" : "client")} ");
            line.Append($"fps={_frames / _statsTimer:0} worst_ms={_worstFrame * 1000f:0.0} players={players} ");

            Items.PlayerInventory local = Items.PlayerInventory.Local;
            if (local != null)
            {
                Vector3 p = local.transform.position;
                Gameplay.PlayerStatus status = Gameplay.PlayerAbilities.Status;
                line.Append($"pos=({p.x:0.0},{p.y:0.0},{p.z:0.0}) hp={status.Health:0} dead={status.Dead} ");
            }

            NetworkDiagnostics diagnostics = runtime != null ? runtime.Diagnostics : null;
            if (diagnostics != null)
            {
                line.Append($"rtt_ms={diagnostics.RoundTripTimeMilliseconds:0.0} pending={diagnostics.PendingInputCount} ");
                line.Append($"corr_m={diagnostics.LatestCorrectionDistance:0.000} corr_max_m={diagnostics.MaximumCorrectionDistance:0.000} ");
                line.Append($"pkts_s={diagnostics.PacketsSent} pkts_r={diagnostics.PacketsReceived} ");
                line.Append($"bytes_s={diagnostics.BytesSent} bytes_r={diagnostics.BytesReceived} ");
            }

            line.Append($"errors={_errors} warnings={_warnings}");
            if (_lastError != null)
                line.Append($" last_error=\"{_lastError}\"");

            Debug.Log(line.ToString());

            _statsTimer = 0f;
            _frames = 0;
            _worstFrame = 0f;
        }

        private static bool HasArg(string[] args, string name)
        {
            foreach (string arg in args)
            {
                if (string.Equals(arg, name, StringComparison.OrdinalIgnoreCase))
                    return true;
            }

            return false;
        }
    }
}
