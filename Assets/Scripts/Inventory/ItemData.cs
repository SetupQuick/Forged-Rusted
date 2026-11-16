using UnityEngine;
using World.Blocks;

namespace Items
{
    public enum ToolType : byte
    {
        None = 0,
        Pickaxe = 1,
        Axe = 2,
        Shovel = 3,
        Sword = 4
    }

    /// <summary>Which armor slot an item goes into (None: not armor).</summary>
    public enum EquipSlot : byte
    {
        None = 0,
        Head = 1,
        Chest = 2,
        Legs = 3,
        Feet = 4
    }

    /// <summary>How an item is held.</summary>
    public enum HoldStyle : byte
    {
        /// <summary>Blocks are carried with both hands, everything else in one.</summary>
        Auto = 0,
        OneHand = 1,

        /// <summary>Big things (blocks, chests, beds...): both arms, in front of the chest.</summary>
        TwoHand = 2
    }

    /// <summary>
    /// Definition of an item type (not an item instance - counts live in
    /// <see cref="ItemStack"/>).
    ///
    /// Item assets go in a Resources/Items folder so
    /// <see cref="ItemDatabase"/> can find them by id. Block items are
    /// created automatically for every placeable block.
    /// </summary>
    [CreateAssetMenu(fileName = "New Item", menuName = "Inventory/Item")]
    public class ItemData : ScriptableObject
    {
        [Tooltip("Unique id used in saves and network messages. " +
                 "Defaults to the asset name.")]
        public string id;

        public string itemName = "New Item";

        [Tooltip("Optional. A voxel-style icon is generated when empty.")]
        public Sprite icon;

        [TextArea]
        public string description;

        [Min(1)]
        public int maxStackSize = 64;

        [Header("Held in hand")]
        [Tooltip("Optional model shown in the player's hand (first person " +
                 "and for other players), e.g. a tool. Its pivot is the " +
                 "grip point. When empty, blocks show a small cube and " +
                 "other items a coloured tile.")]
        public GameObject heldPrefab;

        [Tooltip("Auto: blocks are carried with both hands, other items in one hand.")]
        public HoldStyle holdStyle;

        [Header("Tool / weapon")]
        [Tooltip("Which blocks this tool is good at (see Gameplay.Mining).")]
        public ToolType toolType;

        [Tooltip("Material tier: 0 hand, 1 wood, 2 stone, 3 iron, 4 gold+. " +
                 "Harder ores need a higher tier to drop anything.")]
        [Range(0, 5)]
        public int toolTier;

        [Tooltip("Mining speed multiplier on matching blocks (hand = 1).")]
        [Min(1f)]
        public float toolSpeed = 1f;

        [Tooltip("Damage per hit to creatures (hand = 1).")]
        [Min(0f)]
        public float attackDamage = 1f;

        [Header("Food")]
        [Tooltip("Health restored when eaten (0 = not food).")]
        [Min(0f)]
        public float healAmount;

        [Header("Armor")]
        [Tooltip("Armor slot this item is worn in (None: not armor).")]
        public EquipSlot equipSlot;

        [Tooltip("Armor points; each point takes 4% off damage from creatures (80% at most).")]
        [Min(0f)]
        public float armor;

        [Header("Block")]
        [Tooltip("Placing this item puts a block into the world.")]
        public bool placesBlock;

        public BlockId block;

        /// <summary>Stable id; falls back to the asset name.</summary>
        public string Id =>
            string.IsNullOrEmpty(id) ? name : id;

        public string DisplayName =>
            string.IsNullOrEmpty(itemName) ? name : itemName;

        /// <summary>Tools and weapons go into the hand (weapon) slots.</summary>
        public bool IsWeaponOrTool => toolType != ToolType.None;

        public bool IsArmor => equipSlot != EquipSlot.None;

        /// <summary>The hold style with Auto resolved.</summary>
        public HoldStyle ResolvedHoldStyle =>
            holdStyle != HoldStyle.Auto ? holdStyle :
            placesBlock ? HoldStyle.TwoHand :
            HoldStyle.OneHand;

        /// <summary>Creates the item that represents a block.</summary>
        public static ItemData CreateBlockItem(BlockId blockId)
        {
            BlockDefinition definition = BlockRegistry.Get(blockId);

            var item = CreateInstance<ItemData>();
            item.name = "block_" + blockId;
            item.id = "block:" + blockId.ToString().ToLowerInvariant();
            item.itemName = definition.Name;
            item.placesBlock = true;
            item.block = blockId;
            item.maxStackSize = 64;
            item.hideFlags = HideFlags.DontSave;

            return item;
        }
    }
}
