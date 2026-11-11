using System;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Networking
{
    [DisallowMultipleComponent]
    [RequireComponent(typeof(NetObject))]
    [RequireComponent(typeof(PlayerCameraRig))]
    public sealed class PlayerInputReader : MonoBehaviour
    {
        [Header("Input")]
        [SerializeField]
        private InputActionAsset playerControls;

        [SerializeField]
        private string actionMapName = "Player";

        [Header("Look")]
        [SerializeField]
        private PlayerCameraRig cameraRig;

        [SerializeField]
        private float mouseSensitivity = 2f;

        [SerializeField]
        private float verticalLookLimit = 80f;

        [SerializeField]
        private bool lockCursor = true;

        private InputActionAsset _controlsInstance;
        private InputActionMap _playerMap;

        private InputAction _moveAction;
        private InputAction _lookAction;
        private InputAction _jumpAction;
        private InputAction _sprintAction;
        private InputAction _crouchAction;

        private float _yaw;
        private float _pitch;

        // Like jump: an ability key press is repeated for a few ticks so a
        // lost packet cannot swallow it (the motor detects the new press).
        private int _dashSendTicks;
        private int _grappleSendTicks;

        private int _jumpSendTicks;
        private bool _active;

        private bool _appliedBlocked;

        public bool IsActive => _active;

        private static readonly System.Collections.Generic.HashSet<object> Blockers =
            new System.Collections.Generic.HashSet<object>();

        private static readonly object DefaultBlocker = new object();

        /// <summary>
        /// While true (inventory open, game paused, ...) the local player
        /// does not move or look around, and the mouse cursor is free.
        /// Setting it uses a shared default owner; systems that can overlap
        /// should use <see cref="SetGameplayInputBlocked"/> with their own key.
        /// </summary>
        public static bool GameplayInputBlocked
        {
            get => Blockers.Count > 0;
            set => SetGameplayInputBlocked(DefaultBlocker, value);
        }

        /// <summary>Blocks or unblocks gameplay input on behalf of one owner.</summary>
        public static void SetGameplayInputBlocked(object owner, bool blocked)
        {
            if (blocked)
                Blockers.Add(owner);
            else
                Blockers.Remove(owner);
        }

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetStatics()
        {
            Blockers.Clear();
        }

        /// <summary>Mouse look multiplier from the settings (1 = default).</summary>
        public static float SensitivityMultiplier { get; set; } = 1f;

        public static bool InvertY { get; set; }

        private void Awake()
        {
            if (cameraRig == null)
            {
                cameraRig =
                    GetComponent<PlayerCameraRig>();
            }
        }

        public void Activate()
        {
            if (_active)
                return;

            if (playerControls == null)
            {
                throw new InvalidOperationException(
                    "Assign an InputActionAsset to PlayerInputReader.");
            }

            if (cameraRig == null)
            {
                throw new InvalidOperationException(
                    "Assign PlayerCameraRig to PlayerInputReader.");
            }

            _controlsInstance =
                Instantiate(playerControls);

            _playerMap =
                _controlsInstance.FindActionMap(
                    actionMapName,
                    true);

            _moveAction =
                _playerMap.FindAction(
                    "Move",
                    true);

            _lookAction =
                _playerMap.FindAction(
                    "Look",
                    true);

            _jumpAction =
                _playerMap.FindAction(
                    "Jump",
                    true);

            _sprintAction =
                _playerMap.FindAction(
                    "Sprint",
                    true);

            _crouchAction =
                _playerMap.FindAction(
                    "Crouch",
                    true);

            _yaw =
                transform.eulerAngles.y;

            _pitch =
                cameraRig.Pitch;

            _playerMap.Enable();
            _active = true;

            cameraRig.Activate();

            if (lockCursor)
            {
                Cursor.lockState =
                    CursorLockMode.Locked;

                Cursor.visible = false;
            }
        }

        public void Deactivate()
        {
            if (!_active &&
                _controlsInstance == null)
            {
                cameraRig?.Deactivate();
                return;
            }

            _active = false;

            _playerMap?.Disable();

            if (_controlsInstance != null)
                Destroy(_controlsInstance);

            _controlsInstance = null;
            _playerMap = null;

            _moveAction = null;
            _lookAction = null;
            _jumpAction = null;
            _sprintAction = null;
            _crouchAction = null;

            _jumpSendTicks = 0;

            cameraRig?.Deactivate();

            if (lockCursor)
            {
                Cursor.lockState =
                    CursorLockMode.None;

                Cursor.visible = true;
            }
        }

        public PlayerInputMessage BuildMessage(
            uint networkId,
            uint inputSequence)
        {
            if (!_active || GameplayInputBlocked)
            {
                return new PlayerInputMessage(
                    networkId,
                    inputSequence,
                    Vector2.zero,
                    _yaw,
                    PlayerInputButtons.None);
            }

            PlayerInputButtons buttons =
                PlayerInputButtons.None;

            if (_jumpSendTicks > 0)
            {
                buttons |=
                    PlayerInputButtons.Jump;

                _jumpSendTicks--;
            }

            if (_jumpAction.IsPressed())
            {
                buttons |=
                    PlayerInputButtons.JumpHeld;
            }

            if (_sprintAction.IsPressed())
            {
                buttons |=
                    PlayerInputButtons.Sprint;
            }

            if (_crouchAction.IsPressed())
            {
                buttons |=
                    PlayerInputButtons.Crouch;
            }

            if (_dashSendTicks > 0)
            {
                buttons |= PlayerInputButtons.Dash;
                _dashSendTicks--;
            }

            if (_grappleSendTicks > 0)
            {
                buttons |= PlayerInputButtons.Grapple;
                _grappleSendTicks--;
            }

            Vector2 move = _moveAction.ReadValue<Vector2>();

            // Command-line test bot (-bot / -observe) drives the player.
            if (Game.TestBot.Active)
            {
                move = Game.TestBot.Move;

                if (Game.TestBot.JumpHeld) buttons |= PlayerInputButtons.JumpHeld;
                if (Game.TestBot.Sprint) buttons |= PlayerInputButtons.Sprint;
                if (Game.TestBot.Crouch) buttons |= PlayerInputButtons.Crouch;
            }

            return new PlayerInputMessage(
                networkId,
                inputSequence,
                move,
                _yaw,
                buttons,
                _pitch);
        }

        private void Update()
        {
            if (!_active)
                return;

            ApplyCursorState();

            if (GameplayInputBlocked)
                return;

            if (_jumpAction.WasPressedThisFrame())
                _jumpSendTicks = 3;

            UnityEngine.InputSystem.Keyboard keyboard = UnityEngine.InputSystem.Keyboard.current;
            if (keyboard != null)
            {
                if (keyboard.fKey.wasPressedThisFrame)
                    _dashSendTicks = 3;

                if (keyboard.gKey.wasPressedThisFrame)
                    _grappleSendTicks = 3;
            }

            if (Game.TestBot.Active)
            {
                if (Game.TestBot.JumpPressed)
                    _jumpSendTicks = 3;

                float? observerYaw = Game.TestBot.ObserverYaw(transform);
                _yaw = observerYaw ?? _yaw + Game.TestBot.YawSpeed * Time.deltaTime;
                _pitch = Game.TestBot.Pitch;
            }
            else
            {
                Vector2 look =
                    _lookAction.ReadValue<Vector2>();

                float sensitivity =
                    mouseSensitivity *
                    SensitivityMultiplier;

                _yaw +=
                    look.x *
                    sensitivity;

                _pitch -=
                    look.y *
                    sensitivity *
                    (InvertY ? -1f : 1f);
            }

            _pitch =
                Mathf.Clamp(
                    _pitch,
                    -verticalLookLimit,
                    verticalLookLimit);

            // Yaw rotates the simulation root.
            transform.rotation =
                Quaternion.Euler(
                    0f,
                    _yaw,
                    0f);

            // Pitch affects only the camera target.
            cameraRig.SetPitch(_pitch);
        }

        private void ApplyCursorState()
        {
            if (!lockCursor ||
                _appliedBlocked == GameplayInputBlocked)
            {
                return;
            }

            _appliedBlocked = GameplayInputBlocked;

            Cursor.lockState =
                _appliedBlocked
                    ? CursorLockMode.None
                    : CursorLockMode.Locked;

            Cursor.visible = _appliedBlocked;
        }

        private void OnDestroy()
        {
            Deactivate();
        }
    }
}