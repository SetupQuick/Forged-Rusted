using Gameplay;
using Items;
using UnityEngine;
using UnityEngine.Rendering;
using World.Rendering;

namespace Networking
{
    /// <summary>
    /// The local player's arms in first person, holding the selected item.
    /// Built from the same voxel parts and colours as the player's
    /// character, and animated in code:
    ///   walking/running - arms bob with the steps, lower while sprinting;
    ///   looking around  - arms lag slightly behind the camera (sway);
    ///   jumping/landing - lift while falling, dip on landing;
    ///   crouching       - a little lower;
    ///   breaking/placing- a quick swing;
    ///   swimming        - both arms do breaststrokes, the item is put away.
    ///
    /// The whole rig is scaled down and kept within ~0.25 m of the eye, so
    /// it never pokes into walls (the player is 0.6 m wide) and needs no
    /// extra camera or layer. Added to the local player by PlayerInventory.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class FirstPersonArms : MonoBehaviour
    {
        // Rig scale: modelled at real size, shown at this fraction close to the eye.
        private const float RigScale = 0.35f;

        // Rest pose (in unscaled rig space, metres).
        // Shoulder below and slightly behind the eye (off screen); the arm
        // points forward and a little up, so the hand sits in the lower right.
        private static readonly Vector3 RightShoulder = new Vector3(0.42f, -0.48f, 0.15f);
        private static readonly Vector3 LeftShoulder = new Vector3(-0.42f, -0.48f, 0.15f);
        private static readonly Vector3 RightArmRest = new Vector3(-110f, -14f, 0f);

        // Held items are shown a bit smaller than in the world so they do
        // not cover the view.
        private const float HeldScale = 0.55f;

        private const float SwingDuration = 0.28f;
        private const float WalkStride = 1.3f;

        // Two-handed carry (blocks, chests...): both arms reach forward
        // around the item, which sits low in the middle of the view.
        // Shown at 0.7 of its size so the hands on either side stay in view.
        private static readonly Vector3 CarryPosition = new Vector3(0f, -0.25f, 0.7f);
        private const float CarryScale = 0.7f;
        private static readonly Vector3 RightArmCarry = new Vector3(-113f, -27f, 0f);
        private static readonly Vector3 LeftArmCarry = new Vector3(-113f, 27f, 0f);

        // Long items (swords, tools) are shown about this long (rig metres),
        // so a 1 m sword does not fill the screen.
        private const float HeldLength = 0.42f;
        private static readonly Vector3 LeftArmRest = new Vector3(-110f, 14f, 0f);

        private CharacterMotor _motor;
        private PlayerInventory _inventory;
        private Camera _camera;

        private Transform _rig;
        private Transform _rightArm;
        private Transform _leftArm;
        private Transform _hand;
        private Transform _leftHand;
        private Transform _carry;
        private GameObject _heldModel, _leftModel, _carryModel;
        private ItemData _heldItem, _leftItem, _carryItem;
        private bool _carrying;
        private bool _leftVisible;
        private float _leftShow;
        private Color32? _sleeveArmor;
        private AvatarModel.Palette _palette;
        private Material _material;

        private Vector3 _lastPosition;
        private Vector3 _velocity;
        private float _phase;
        private float _swingTime = 1f;
        private float _leftSwingTime = 1f;
        private float _landDip;
        private bool _wasAirborne;
        private float _fallSpeed;
        private Quaternion _lastCameraRotation;
        private Vector2 _sway;
        private float _swimBlend;

        private void Awake()
        {
            _motor = GetComponent<CharacterMotor>();
            _inventory = GetComponent<PlayerInventory>();
        }

        private void OnEnable()
        {
            if (_inventory != null)
                _inventory.Swung += OnSwung;
        }

        private void OnDisable()
        {
            if (_inventory != null)
                _inventory.Swung -= OnSwung;
        }

        private void OnDestroy()
        {
            if (_rig != null)
                Destroy(_rig.gameObject);
        }

        private void OnSwung(int hand)
        {
            if (hand == 1)
                _leftSwingTime = 0f;
            else
                _swingTime = 0f;
        }

        private void Build(Camera camera)
        {
            if (_rig != null)
                Destroy(_rig.gameObject);

            _camera = camera;
            _material = Resources.Load<Material>("World/ChunkMaterial");

            NetObject netObject = GetComponent<NetObject>();
            uint id = netObject != null && netObject.OwnerPeerId != 0 ? netObject.OwnerPeerId : 1u;
            AvatarModel.Palette palette = AvatarModel.PaletteFor(id);
            _palette = palette;

            var armor = new AvatarModel.ArmorColors { Chestplate = _sleeveArmor };

            _rig = new GameObject("First Person Arms").transform;
            _rig.SetParent(camera.transform, false);
            _rig.localScale = Vector3.one * RigScale;

            _rightArm = Part("Right Arm", _rig, RightShoulder, AvatarModel.Arm(palette, armor));
            _leftArm = Part("Left Arm", _rig, LeftShoulder, AvatarModel.Arm(palette, armor));

            // The grip points at the bottom of each arm.
            _hand = new GameObject("Hand").transform;
            _hand.SetParent(_rightArm, false);
            _hand.localPosition = new Vector3(0f, -7.5f * AvatarModel.Voxel, 0.06f);
            _hand.localRotation = Quaternion.Euler(110f, 14f, 0f);
            _hand.localScale = Vector3.one * HeldScale;

            _leftHand = new GameObject("Left Hand").transform;
            _leftHand.SetParent(_leftArm, false);
            _leftHand.localPosition = new Vector3(0f, -7.5f * AvatarModel.Voxel, 0.06f);
            _leftHand.localRotation = Quaternion.Euler(110f, -14f, 0f);
            _leftHand.localScale = Vector3.one * HeldScale;

            // Two-handed items in front, between both hands (real size).
            _carry = new GameObject("Carry").transform;
            _carry.SetParent(_rig, false);
            _carry.localPosition = CarryPosition;
            _carry.localScale = Vector3.one * CarryScale;

            _heldItem = _leftItem = _carryItem = null;
            _heldModel = _leftModel = _carryModel = null;
            _lastPosition = transform.position;
            _lastCameraRotation = camera.transform.rotation;
        }

        private Transform Part(string name, Transform parent, Vector3 position, World.Rendering.ChunkMeshData data)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = position;

            var mesh = new Mesh { name = "FP " + name };
            mesh.SetVertices(data.Vertices);
            mesh.SetNormals(data.Normals);
            mesh.SetColors(data.Colors);
            mesh.SetTriangles(data.Triangles, 0, true);

            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var renderer = go.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = _material;
            renderer.shadowCastingMode = ShadowCastingMode.Off; // the body's shadow is drawn by PlayerAvatar
            renderer.receiveShadows = true;

            return go.transform;
        }

        private void LateUpdate()
        {
            Camera camera = Camera.main;

            if (camera == null)
                return;

            if (_rig == null || _camera != camera)
                Build(camera);

            float dt = Mathf.Max(Time.deltaTime, 1e-4f);
            UpdateHeldItem();

            // Movement from the actual position (same as the third-person avatar).
            Vector3 position = transform.position;
            Vector3 frameVelocity = (position - _lastPosition) / dt;
            _lastPosition = position;

            if (frameVelocity.sqrMagnitude > 400f)
                frameVelocity = Vector3.zero;

            _velocity = Vector3.Lerp(_velocity, frameVelocity, 1f - Mathf.Exp(-12f * dt));

            float speed = new Vector3(_velocity.x, 0f, _velocity.z).magnitude;
            bool swimming = _motor != null && _motor.IsSwimming;
            bool airborne = !swimming && Mathf.Abs(_velocity.y) > 1.2f;
            float crouch = _motor != null ? _motor.CrouchAmount : 0f;

            // Landing dip.
            if (_wasAirborne && !airborne && _fallSpeed > 3f)
                _landDip = Mathf.Clamp(_fallSpeed * 0.012f, 0f, 0.09f);

            _fallSpeed = airborne ? Mathf.Max(_fallSpeed, -_velocity.y) : 0f;
            _wasAirborne = airborne;
            _landDip = Mathf.MoveTowards(_landDip, 0f, dt * 0.4f);

            // Sway: arms lag behind camera turns.
            Quaternion cameraRotation = camera.transform.rotation;
            Quaternion delta = cameraRotation * Quaternion.Inverse(_lastCameraRotation);
            _lastCameraRotation = cameraRotation;

            Vector3 euler = delta.eulerAngles;
            float yawDelta = Mathf.DeltaAngle(0f, euler.y);
            float pitchDelta = Mathf.DeltaAngle(0f, euler.x);
            Vector2 targetSway = new Vector2(Mathf.Clamp(-yawDelta * 0.6f, -6f, 6f), Mathf.Clamp(-pitchDelta * 0.6f, -6f, 6f));
            _sway = Vector2.Lerp(_sway, targetSway, 1f - Mathf.Exp(-10f * dt));

            _swimBlend = Mathf.MoveTowards(_swimBlend, swimming ? 1f : 0f, dt * 4f);
            _swingTime += dt / SwingDuration;
            _leftSwingTime += dt / SwingDuration;
            _leftShow = Mathf.MoveTowards(_leftShow, _leftVisible ? 1f : 0f, dt * 5f);

            Animate(dt, speed, crouch, airborne);
        }

        private void Animate(float dt, float speed, float crouch, bool airborne)
        {
            float t = Time.time;
            float move = Mathf.Clamp01(speed / 3f);
            float run = Mathf.Clamp01((speed - 3f) / 3f);

            if (!airborne && _swimBlend < 0.5f)
                _phase += speed / WalkStride * Mathf.PI * 2f * dt;

            // Rig offset: step bob (figure eight), breathing, crouch, landing, falling.
            float bobX = Mathf.Sin(_phase) * (0.025f * move + 0.02f * run);
            float bobY = -Mathf.Abs(Mathf.Cos(_phase)) * (0.03f * move + 0.03f * run);
            float breathe = Mathf.Sin(t * 1.6f) * 0.006f * (1f - move);
            float fall = airborne ? Mathf.Clamp(-_velocity.y * 0.01f, -0.04f, 0.06f) : 0f;

            Vector3 offset = new Vector3(bobX, bobY + breathe - crouch * 0.03f - run * 0.04f - _landDip + fall, -run * 0.03f);
            _rig.localPosition = offset * RigScale;
            _rig.localRotation = Quaternion.Euler(_sway.y, _sway.x, -bobX * 60f);

            // Right arm: rest pose, sprint tilt, swing.
            Vector3 right = RightArmRest + new Vector3(18f * run, 0f, 0f);
            Vector3 left = LeftArmRest + new Vector3(18f * run, 0f, 0f);

            if (_carrying)
            {
                // Both arms around the carried item; it bobs with the steps.
                right = RightArmCarry;
                left = LeftArmCarry;
                _carry.localPosition = CarryPosition + new Vector3(0f, -run * 0.05f, 0f);
            }
            else if (_swingTime < 1f)
            {
                // A quick jab in towards the crosshair, with a twist.
                float s = Mathf.Sin(_swingTime * Mathf.PI);
                right += new Vector3(-10f * s, -24f * s, -28f * s);
            }

            if (!_carrying && _leftSwingTime < 1f)
            {
                float s = Mathf.Sin(_leftSwingTime * Mathf.PI);
                left += new Vector3(-10f * s, 24f * s, 28f * s);
            }

            Quaternion rightLand = Quaternion.Euler(right);

            // The left arm only comes into view to hold something (a second
            // weapon, or a two-handed item); otherwise it hangs below the view.
            float show = _carrying ? 1f : _leftShow;
            Quaternion leftLand = Quaternion.Slerp(Quaternion.Euler(-60f, 10f, 0f), Quaternion.Euler(left), show);

            // Swimming: breaststroke with both arms; the item is put away.
            float stroke = t * 3.2f;
            Quaternion rightSwim = Quaternion.Euler(-118f + Mathf.Sin(stroke) * 15f, -24f - Mathf.Cos(stroke) * 30f, 0f);
            Quaternion leftSwim = Quaternion.Euler(-118f + Mathf.Sin(stroke) * 15f, 24f + Mathf.Cos(stroke) * 30f, 0f);

            _rightArm.localRotation = Quaternion.Slerp(rightLand, rightSwim, _swimBlend);
            _leftArm.localRotation = Quaternion.Slerp(leftLand, leftSwim, _swimBlend);
            float lowered = Mathf.Max(1f - (_carrying ? 1f : _leftShow), 0f) * (1f - _swimBlend);
            _leftArm.localPosition = LeftShoulder + new Vector3(0f, -0.45f * lowered, 0f);

            bool showItems = _swimBlend < 0.5f;
            if (_heldModel != null) _heldModel.SetActive(showItems);
            if (_leftModel != null) _leftModel.SetActive(showItems);
            if (_carryModel != null) _carryModel.SetActive(showItems);
        }

        private void UpdateHeldItem()
        {
            Gameplay.VisibleEquipment equipment = _inventory != null && _inventory.Container != null
                ? _inventory.Visible
                : default;

            // Armor on the sleeves follows the chestplate.
            Color32? sleeve = equipment.Chest != null ? (Color32)GameItems.ArmorColor(equipment.Chest) : (Color32?)null;
            if (!SameColor(sleeve, _sleeveArmor))
            {
                _sleeveArmor = sleeve;
                var armor = new AvatarModel.ArmorColors { Chestplate = sleeve };
                SetMesh(_rightArm, AvatarModel.Arm(_palette, armor));
                SetMesh(_leftArm, AvatarModel.Arm(_palette, armor));
            }

            ItemData right = equipment.RightHand;
            _carrying = right != null && right.ResolvedHoldStyle == HoldStyle.TwoHand;
            _leftVisible = equipment.WeaponsDrawn || equipment.LeftHand != null;

            bool changed = Set(ref _heldModel, ref _heldItem, _carrying ? null : right, _hand);
            Set(ref _carryModel, ref _carryItem, _carrying ? right : null, _carry);
            Set(ref _leftModel, ref _leftItem, _carrying ? null : equipment.LeftHand, _leftHand);

            _hand.localScale = Vector3.one * HandScaleFor(_heldItem);
            _leftHand.localScale = Vector3.one * HandScaleFor(_leftItem);

            // Swing the new item into view.
            if (changed && _heldModel != null)
                _swingTime = 0.5f;
        }

        private bool Set(ref GameObject model, ref ItemData current, ItemData item, Transform anchor)
        {
            if (item == current && (model != null || item == null))
                return false;

            current = item;

            if (model != null)
                Destroy(model);

            model = HeldItemModel.Create(item, anchor, _material, castShadows: false);
            return true;
        }

        /// <summary>Long items are scaled to <see cref="HeldLength"/>; small ones keep HeldScale.</summary>
        private static float HandScaleFor(ItemData item)
        {
            if (item == null)
                return HeldScale;

            return Mathf.Min(HeldScale, HeldLength / HeldItemModel.LengthOf(item));
        }

        private static bool SameColor(Color32? a, Color32? b) =>
            a.HasValue == b.HasValue && (!a.HasValue || (a.Value.r == b.Value.r && a.Value.g == b.Value.g && a.Value.b == b.Value.b));

        private static void SetMesh(Transform part, ChunkMeshData data)
        {
            if (part == null || !part.TryGetComponent(out MeshFilter filter))
                return;

            Mesh old = filter.sharedMesh;
            var mesh = new Mesh { name = old != null ? old.name : "FP Arm" };
            mesh.SetVertices(data.Vertices);
            mesh.SetNormals(data.Normals);
            mesh.SetColors(data.Colors);
            mesh.SetTriangles(data.Triangles, 0, true);
            filter.sharedMesh = mesh;

            if (old != null)
                Destroy(old);
        }
    }
}
