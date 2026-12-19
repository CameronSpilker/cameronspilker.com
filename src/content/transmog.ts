/**
 * Copy for `/transmog`, the World of Warcraft outfit planner. The components
 * under `src/components/transmog` hold no strings of their own.
 */

export const transmog = {
  slug: "transmog",
  name: "Transmog planner",
  title: "Plan a transmog on your phone",
  description:
    "Look up a WoW Forever character, or start from a class and race, try Forever's gear in every slot, save outfits and get a list of where each piece comes from.",
  lede:
    "For WoW Forever. Look up your character or start from a class and race, pick a look for each slot from Forever's gear, see it in 3D on Wowhead, and keep a list of where every piece comes from.",
  section: { href: "/transmog", label: "transmog" },

  off: {
    title: "Not switched on yet",
    body: "This needs a Blizzard API key on the server, and there is not one set yet.",
  },

  start: {
    tabs: { character: "My character", scratch: "From scratch" },
    region: "Region",
    regions: { us: "Americas", eu: "Europe" },
    name: "First name",
    namePlaceholder: "Name",
    surname: "Surname",
    surnamePlaceholder: "Surname",
    load: "Load character",
    loading: "Looking them up",
    note: "WoW Forever characters only. Blizzard hides characters that have not logged in for a while.",
    cls: "Class",
    race: "Race",
    gender: "Body",
    genders: { male: "Male", female: "Female" },
    level: "Level",
    levelHint: "Only gear you could use by this level shows up.",
    begin: "Start building",
    errors: {
      bad_request: "Check the name and surname: letters only, 2 to 12 for a name.",
      not_found: "No Forever character by that name. Check the spelling, or log in once so Blizzard sees them.",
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
    save: "Save to this browser",
    saved: "Saved",
    share: "Copy link",
    copied: "Link copied",
    image: "Save as image",
    imageBusy: "Drawing it",
    imageFailed: "Could not draw the image. Try again.",
    keep: "This page's address is the outfit, ticks and all, and it never runs out. Bookmark it or text it to yourself to come back to it on any device.",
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
    lede: "Kept in this browser only, and a phone can clear it. The link is the copy that lasts.",
    empty: "Nothing saved yet.",
    open: "Open",
    remove: "Delete",
    pieces: (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`,
  },

  image: {
    label: "WOW FOREVER TRANSMOG",
    footer: "cameronspilker.com/transmog",
    file: "transmog.png",
    scan: "Scan to open this outfit",
    scanMore: "Change it, tick pieces off, or see it in 3D on Wowhead.",
  },

  footnote:
    "Item data and character lookups come from Blizzard's API. The 3D view and item sources are Wowhead's. Not made by or tied to either.",
} as const;
