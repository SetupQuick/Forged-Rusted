using System;
using System.Text;
using Networking;
using UnityEngine;

namespace Game
{
    /// <summary>
    /// Multiplayer test helper, off unless started with one of these
    /// command-line options (nothing changes in normal play):
    ///   -bot       fake input: walks in circles, sprints, crouches, jumps,
    ///              switches hotbar items, draws its weapons and swings
    ///              both hands, and half the bots change into iron
    ///              armor, so many clients can be
    ///              tested on one machine without anyone at the keyboard
    ///              (capped at 30 FPS); add -bot-nojump to leave out jumps;
    ///   -observe   stands still and keeps turning towards the other
    ///              players (for watching / screenshots of them); carries
    ///              a block for the first 90 s, has its weapons drawn
    ///              from 90 to 130 s, opens the inventory at 130-145 s;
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

        /// <summary>Bots spend half the time with weapons drawn, swinging both hands in turn.</summary>
        public static bool WantWeaponsDrawn { get; private set; }

        public static bool SwingRight { get; private set; }
        public static bool SwingLeft { get; private set; }

        private bool _armorSwapped;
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
            WantWeaponsDrawn = SwingRight = SwingLeft = false;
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

            // Every 30 s: 15 s with weapons drawn (swinging right, then
            // left), 15 s using the hotbar (tools, blocks carried in both hands).
            WantWeaponsDrawn = (t + _cycleOffset) % 30f >= 15f;
            SwingRight = WantWeaponsDrawn && Mathf.Repeat(t, 0.9f) < 0.45f;
            SwingLeft = WantWeaponsDrawn && !SwingRight;

            // Half the bots change into the iron armor from their backpack,
            // through the same inventory clicks a player makes.
            if (!_armorSwapped && t > 8f)
                SwapArmor();

            if (!WantWeaponsDrawn && t >= _nextSlot)
            {
                _nextSlot = t + 2f + (float)_random.NextDouble() * 2f;
                WantedSlot = _random.Next(0, 9);
            }
        }

        private void SwapArmor()
        {
            Items.PlayerInventory inventory = Items.PlayerInventory.Local;
            if (inventory == null || inventory.Container == null)
                return;

            _armorSwapped = true;

            if (_random.Next(2) == 0)
                return;

            Items.InventoryContainer container = inventory.Container;

            // Shift-click: take the worn pieces off, then put the iron ones on.
            for (int slot = Gameplay.InventoryLayout.HeadSlot; slot <= Gameplay.InventoryLayout.FeetSlot; slot++)
                if (!container[slot].IsEmpty)
                    inventory.Click(slot, 0, true);

            for (int slot = 0; slot < container.StorageCount; slot++)
            {
                Items.ItemStack stack = container[slot];
                if (!stack.IsEmpty && stack.Item.IsArmor && stack.Item.Id.StartsWith("armor:iron_"))
                    inventory.Click(slot, 0, true);
            }

            Debug.Log("TestBot: changed into iron armor (armor points " +
                      Gameplay.InventoryLayout.ArmorPoints(container) + ").");
        }

        private void DriveObserver()
        {
            Move = Vector2.zero;
            Sprint = Crouch = JumpHeld = false;
            YawSpeed = 0f;
            Pitch = 8f;

            // A fixed timeline, so screenshots show each way of holding
            // things: a block carried in both hands, both weapons drawn,
            // the inventory screen, then a sword from the hotbar.
            float t = Time.time;
            WantWeaponsDrawn = t >= 90f && t < 130f;
            WantedSlot = WantWeaponsDrawn ? -1 : t < 90f ? 4 : 0;

            bool showInventory = t >= 130f && t < 145f;
            if (showInventory != _inventoryShown)
            {
                GameUI.InventoryUI ui = FindAnyObjectByType<GameUI.InventoryUI>();
                if (ui != null)
                {
                    ui.SetOpen(showInventory);
                    _inventoryShown = showInventory;
                }
            }
        }

        private bool _inventoryShown;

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
