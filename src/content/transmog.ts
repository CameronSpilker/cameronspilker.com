/**
 * Copy for `/transmog`, the World of Warcraft outfit planner. The components
 * under `src/components/transmog` hold no strings of their own.
 */

export const transmog = {
  slug: "transmog",
  name: "Transmog planner",
  title: "Plan a transmog on your phone",
  description:
    "Look up a World of Warcraft character, or start from a class and race, try gear in every slot, save outfits and get a list of where each piece comes from.",
  lede:
    "Look up your character or start from a class and race. Pick a look for each slot, see it in 3D on Wowhead, and keep a list of where every piece comes from.",
  section: { href: "/transmog", label: "transmog" },

  off: {
    title: "Not switched on yet",
    body: "This needs a Blizzard API key on the server, and there is not one set yet.",
  },

  start: {
    tabs: { character: "My character", scratch: "From scratch" },
    region: "Region",
    regions: { us: "Americas", eu: "Europe", kr: "Korea", tw: "Taiwan" },
    realm: "Realm",
    realmPlaceholder: "Area 52",
    name: "Character",
    namePlaceholder: "Name",
    load: "Load character",
    loading: "Looking them up",
    note: "Retail characters only. Blizzard hides characters that have not logged in for a while.",
    cls: "Class",
    race: "Race",
    gender: "Body",
    genders: { male: "Male", female: "Female" },
    level: "Level",
    levelHint: "Only gear you could use by this level shows up.",
    begin: "Start building",
    errors: {
      bad_request: "Check the realm and the name. Names are 2 to 12 letters.",
      not_found: "No character by that name on that realm. Check the spelling, or log in once so Blizzard sees them.",
      busy: "Blizzard is busy right now. Try again in a minute.",
      not_configured: "This is not switched on yet.",
      other: "Something went wrong asking Blizzard. Try again.",
    },
  },

  builder: {
    change: "Change character",
    wearing: "Wearing now",
    armor: "armor",
    level: "Level",
    threeD: "See it in 3D on Wowhead",
    threeDNote: "Opens Wowhead's dressing room with every piece on. The face and hair are the default ones.",
    save: "Save outfit",
    saved: "Saved",
    share: "Copy share link",
    copied: "Link copied",
    outfitName: "Outfit name",
    defaultName: "New outfit",
    pick: "Pick",
    swap: "Swap",
    clear: "Clear",
    empty: "Nothing picked",
    reset: "Back to what they wear",
  },

  picker: {
    title: (slot: string) => `${slot}`,
    search: "Search by name",
    close: "Close",
    loading: "Looking",
    none: "Nothing matches. Try fewer letters.",
    more: "Show more",
    level: (n: number) => (n > 0 ? `Level ${n}` : "Any level"),
    current: "On now",
  },

  list: {
    title: "Punch list",
    lede: "Where each piece comes from. Tick them off as you get them.",
    empty: "Pick some pieces and they show up here.",
    loading: "Finding where it drops",
    drop: (boss: string, instance: string, more: number) =>
      `Drops from ${boss}, ${instance}${more > 0 ? ` (and ${more} more)` : ""}`,
    auction: "Binds when equipped, so check the auction house",
    unknown: "Quest, vendor or world drop: see the sources on Wowhead",
    wowhead: "Sources on Wowhead",
    copy: "Copy the list",
    copied: "List copied",
    got: "Got it",
  },

  outfits: {
    title: "Saved outfits",
    lede: "Kept in this browser only. Use a share link to move one to another device.",
    empty: "Nothing saved yet.",
    open: "Open",
    remove: "Delete",
    pieces: (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`,
  },

  footnote:
    "Item data and character lookups come from Blizzard's API. The 3D view and item sources are Wowhead's. Not made by or tied to either.",
} as const;
