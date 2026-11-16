using Items;
using World.Blocks;

namespace Gameplay
{
    /// <summary>
    /// Inventory size, equipment slots and starting items, shared by server
    /// and client.
    ///
    ///   0..8    hotbar
    ///   9..35   backpack
    ///   36..39  armor: head, chest, legs, feet
    ///   40, 41  weapon slots: main (right) hand, off (left) hand
    ///
    /// The weapon slots are used while weapons are drawn (X); otherwise
    /// the right hand holds the selected hotbar item.
    /// </summary>
    public static class InventoryLayout
    {
        public const int HotbarSize = 9;
        public const int BackpackSize = 27;
        public const int StorageCount = HotbarSize + BackpackSize;

        public const int HeadSlot = StorageCount;
        public const int ChestSlot = StorageCount + 1;
        public const int LegsSlot = StorageCount + 2;
        public const int FeetSlot = StorageCount + 3;
        public const int MainHandSlot = StorageCount + 4;
        public const int OffHandSlot = StorageCount + 5;

        public const int SlotCount = StorageCount + 6;

        /// <summary>Damage taken off per armor point, and the most armor can take off.</summary>
        public const float ArmorReductionPerPoint = 0.04f;
        public const float MaxArmorReduction = 0.8f;

        /// <summary>
        /// Players start with some building blocks until mining and
        /// crafting exist. Set to false to start empty.
        /// </summary>
        public static bool GiveStarterBlocks = true;

        private static readonly BlockId[] StarterBlocks =
        {
            BlockId.Grass, BlockId.Dirt, BlockId.Stone, BlockId.Sand,
            BlockId.Log, BlockId.Leaves, BlockId.Sandstone, BlockId.AutumnLeaves, BlockId.Snow, BlockId.Chest
        };

        public static InventoryContainer CreateContainer()
        {
            return new InventoryContainer(SlotCount, HotbarSize, StorageCount, Accepts);
        }

        /// <summary>Which items an equipment slot takes.</summary>
        public static bool Accepts(int slot, ItemData item)
        {
            if (item == null || slot < StorageCount)
                return true;

            switch (slot)
            {
                case HeadSlot: return item.equipSlot == EquipSlot.Head;
                case ChestSlot: return item.equipSlot == EquipSlot.Chest;
                case LegsSlot: return item.equipSlot == EquipSlot.Legs;
                case FeetSlot: return item.equipSlot == EquipSlot.Feet;
                case MainHandSlot:
                case OffHandSlot: return item.IsWeaponOrTool;
                default: return false;
            }
        }

        public static bool IsArmorSlot(int slot) => slot >= HeadSlot && slot <= FeetSlot;

        public static string SlotName(int slot)
        {
            switch (slot)
            {
                case HeadSlot: return "Head";
                case ChestSlot: return "Chest";
                case LegsSlot: return "Legs";
                case FeetSlot: return "Feet";
                case MainHandSlot: return "Main hand";
                case OffHandSlot: return "Off hand";
                default: return string.Empty;
            }
        }

        /// <summary>What the right hand holds: the main weapon while weapons are drawn, else the selected hotbar item.</summary>
        public static ItemStack MainHand(InventoryContainer container, int selectedSlot, bool weaponsDrawn)
        {
            if (container == null)
                return ItemStack.Empty;

            if (weaponsDrawn)
                return container.Count > MainHandSlot ? container[MainHandSlot] : ItemStack.Empty;

            return selectedSlot >= 0 && selectedSlot < container.HotbarSize ? container[selectedSlot] : ItemStack.Empty;
        }

        /// <summary>What the left hand holds: the off-hand weapon while weapons are drawn.</summary>
        public static ItemStack OffHand(InventoryContainer container, bool weaponsDrawn)
        {
            return weaponsDrawn && container != null && container.Count > OffHandSlot
                ? container[OffHandSlot]
                : ItemStack.Empty;
        }

        /// <summary>The slot whose item the right hand uses (for tools and drops).</summary>
        public static int MainHandIndex(int selectedSlot, bool weaponsDrawn) =>
            weaponsDrawn ? MainHandSlot : selectedSlot;

        /// <summary>Armor points of everything worn.</summary>
        public static float ArmorPoints(InventoryContainer container)
        {
            float total = 0f;

            if (container == null || container.Count <= FeetSlot)
                return total;

            for (int slot = HeadSlot; slot <= FeetSlot; slot++)
            {
                ItemStack stack = container[slot];
                if (!stack.IsEmpty)
                    total += stack.Item.armor;
            }

            return total;
        }

        /// <summary>Fraction of a creature's damage that armor takes off.</summary>
        public static float ArmorReduction(float armorPoints) =>
            System.Math.Min(MaxArmorReduction, System.Math.Max(0f, armorPoints) * ArmorReductionPerPoint);

        /// <summary>Test tools in the first hotbar slots (until crafting exists).</summary>
        public static bool GiveStarterTools = true;

        /// <summary>Test equipment (until crafting exists): leather armor, a sword in each hand, and an iron set to try.</summary>
        public static bool GiveStarterEquipment = true;

        public static void AddStarterItems(InventoryContainer container)
        {
            if (GiveStarterTools)
            {
                foreach (ToolType type in new[] { ToolType.Sword, ToolType.Pickaxe, ToolType.Axe, ToolType.Shovel })
                {
                    if (ItemDatabase.TryGet(GameItems.ToolId("stone", type), out ItemData tool))
                        container.Add(tool, 1);
                }
            }

            if (GiveStarterBlocks)
            {
                foreach (BlockId block in StarterBlocks)
                {
                    ItemData item = ItemDatabase.GetBlockItem(block);

                    if (item != null)
                        container.Add(item, 64);
                }
            }

            if (GiveStarterEquipment && container.Count >= SlotCount)
            {
                Equip(container, HeadSlot, GameItems.ArmorId("leather", EquipSlot.Head));
                Equip(container, ChestSlot, GameItems.ArmorId("leather", EquipSlot.Chest));
                Equip(container, LegsSlot, GameItems.ArmorId("leather", EquipSlot.Legs));
                Equip(container, FeetSlot, GameItems.ArmorId("leather", EquipSlot.Feet));
                Equip(container, MainHandSlot, GameItems.ToolId("iron", ToolType.Sword));
                Equip(container, OffHandSlot, GameItems.ToolId("iron", ToolType.Sword));

                foreach (EquipSlot slot in new[] { EquipSlot.Head, EquipSlot.Chest, EquipSlot.Legs, EquipSlot.Feet })
                    if (ItemDatabase.TryGet(GameItems.ArmorId("iron", slot), out ItemData piece))
                        container.Add(piece, 1);

                if (ItemDatabase.TryGet(GameItems.ToolId("gold", ToolType.Sword), out ItemData gold))
                    container.Add(gold, 1);
            }
        }

        private static void Equip(InventoryContainer container, int slot, string itemId)
        {
            if (container[slot].IsEmpty && ItemDatabase.TryGet(itemId, out ItemData item) && Accepts(slot, item))
                container.Set(slot, new ItemStack(item, 1));
        }
    }
}
