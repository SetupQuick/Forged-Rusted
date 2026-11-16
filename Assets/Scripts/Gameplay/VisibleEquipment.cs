using Items;

namespace Gameplay
{
    /// <summary>
    /// What other players can see on a player: the items in each hand,
    /// the weapons carried on the back (while not drawn), and the armor.
    /// Computed from the inventory on the server and sent to everyone when
    /// it changes; the local player computes its own the same way.
    /// </summary>
    public struct VisibleEquipment
    {
        public const int ItemCount = 8;

        public ItemData RightHand;
        public ItemData LeftHand;
        public ItemData BackRight;   // main weapon, holstered
        public ItemData BackLeft;    // off-hand weapon, holstered
        public ItemData Head;
        public ItemData Chest;
        public ItemData Legs;
        public ItemData Feet;

        /// <summary>True while weapons are drawn (fighting stance).</summary>
        public bool WeaponsDrawn;

        public static VisibleEquipment From(InventoryContainer container, int selectedSlot, bool weaponsDrawn)
        {
            if (container == null || container.Count < InventoryLayout.SlotCount)
                return default;

            ItemData Slot(int index) => container[index].IsEmpty ? null : container[index].Item;

            return new VisibleEquipment
            {
                RightHand = InventoryLayout.MainHand(container, selectedSlot, weaponsDrawn).Item,
                LeftHand = InventoryLayout.OffHand(container, weaponsDrawn).Item,
                BackRight = weaponsDrawn ? null : Slot(InventoryLayout.MainHandSlot),
                BackLeft = weaponsDrawn ? null : Slot(InventoryLayout.OffHandSlot),
                Head = Slot(InventoryLayout.HeadSlot),
                Chest = Slot(InventoryLayout.ChestSlot),
                Legs = Slot(InventoryLayout.LegsSlot),
                Feet = Slot(InventoryLayout.FeetSlot),
                WeaponsDrawn = weaponsDrawn
            };
        }

        public ItemData this[int index]
        {
            get
            {
                switch (index)
                {
                    case 0: return RightHand;
                    case 1: return LeftHand;
                    case 2: return BackRight;
                    case 3: return BackLeft;
                    case 4: return Head;
                    case 5: return Chest;
                    case 6: return Legs;
                    case 7: return Feet;
                    default: return null;
                }
            }
            set
            {
                switch (index)
                {
                    case 0: RightHand = value; break;
                    case 1: LeftHand = value; break;
                    case 2: BackRight = value; break;
                    case 3: BackLeft = value; break;
                    case 4: Head = value; break;
                    case 5: Chest = value; break;
                    case 6: Legs = value; break;
                    case 7: Feet = value; break;
                }
            }
        }

        public bool SameAs(VisibleEquipment other)
        {
            if (WeaponsDrawn != other.WeaponsDrawn)
                return false;

            for (int i = 0; i < ItemCount; i++)
                if (this[i] != other[i])
                    return false;

            return true;
        }
    }
}
