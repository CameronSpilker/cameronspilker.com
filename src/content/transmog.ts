/**
 * Copy for `/transmog`, the World of Warcraft outfit planner. The components
 * under `src/components/transmog` hold no strings of their own.
 */

export const transmog = {
  slug: "transmog",
  name: "Transmog planner",
  title: "Transmog Planner",
  tag: "WoW Forever",
  back: "cameronspilker.com",
  description:
    "Look up a WoW Forever character, or start from a class and race, try Forever's gear in every slot, save outfits and get a list of where each piece comes from.",

  /** The card a messaging app shows when someone pastes a /transmog link. Drawn in src/components/transmog/ShareCard.tsx. */
  share: {
    alt: "Transmog Planner for WoW Forever: an outfit on the character pane",
    title: "Transmog Planner · WoW Forever",
    description: "Try Forever's gear on your character in every slot, see it in 3D, and get a list of where each piece drops. Free, no sign in.",
    kicker: "WOW FOREVER",
    headline: "Plan your look, slot by slot.",
    highlights: ["Look up your character, or start fresh", "Try every look on in 3D", "A list of where each piece drops"],
    pane: { name: "Example outfit", level: "Level 60 Human", cls: "Warrior" },
    url: "cameronspilker.com/transmog",
  },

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
    remembered: "Remembered on this device.",
    forget: "Forget",
    note: "WoW Forever characters only. Blizzard hides characters that have not logged in for a while.",
    cls: "Class",
    race: "Race",
    gender: "Body",
    genders: { male: "Male", female: "Female" },
    level: "Level",
    levelHint: "Sets what armor you can wear and which gear shows first.",
    begin: "Start building",
    errors: {
      bad_request: "Check the name and surname: letters only, 2 to 12 for a name.",
      not_found: "No Forever character by that name. Check the spelling, or log in once so Blizzard sees them.",
      busy: "Blizzard is busy right now. Try again in a minute.",
      not_configured: "This is not switched on yet.",
      other: "Something went wrong asking Blizzard. Try again.",
    },
  },

  tabs: { outfit: "Outfit", list: "Punch list", saved: "Saved" },

  doll: {
    inGame: "In game now",
    noPicture: "No picture for a character built from scratch",
    threeD: "Open on Wowhead",
    threeDNote: "Opens Wowhead's dressing room with every piece on, on your character's body.",
    tapSlot: "Tap a slot to change it.",
    empty: "Empty",
    noSlot: "This class has nothing for this slot",
    save: "Save",
    saved: "Saved to this browser",
    share: "Copy link",
    copied: "Link copied",
    image: "Save image",
    imageBusy: "Drawing it",
    imageFailed: "Could not draw the image. Try again.",
    keep: "The page's address is this outfit, ticks and all, and it never runs out. Bookmark it or text it to yourself.",
    outfitName: "Outfit name",
    defaultName: "New outfit",
    change: "Change character",
    reset: "Back to what they wear",
    level: "Level",
  },

  preview: {
    loading: "Loading 3D",
    hint: "Drag to turn",
    failed: "The 3D model did not load. Open it on Wowhead instead.",
    missing: (n: number) => `${n} ${n === 1 ? "piece has" : "pieces have"} no 3D model yet`,
  },

  browser: {
    looks: "Looks",
    sets: "Sets",
    close: "Close",
    done: "Done",
    putBack: "Put back",
    takeOff: "Take it off",
    wearing: "Wearing",
    loading: "Gathering the gear",
    none: "Nothing fits these filters. Try Any level or another type.",
    error: "Something went wrong asking Blizzard. Try again.",
    retry: "Try again",
    caps: {
      now: "Wearable now",
      soon: (level: number) => `Up to ${level}`,
      any: "Any level",
    },
    qualities: { COMMON: "Common", UNCOMMON: "Uncommon", RARE: "Rare", EPIC: "Epic", LEGENDARY: "Legendary" } as Record<string, string>,
    more: "More filters",
    less: "Fewer filters",
    sort: "Order",
    sorts: { level: "Closest to your level", ilvl: "Item level", name: "Name" },
    search: "Search by name",
    favourites: "Favourites",
    hidden: (n: number) => `Hidden (${n})`,
    hide: "Hide this look",
    unhide: "Show this look again",
    fav: "Favourite this look",
    unfav: "Take it out of favourites",
    hiddenToast: "Look hidden on this device.",
    undo: "Undo",
    sameLook: (n: number) => `${n} more ${n === 1 ? "item looks" : "items look"} the same`,
    fewer: "Hide them",
    level: (n: number) => (n > 0 ? `Level ${n}` : "Any level"),
    ilvl: (n: number) => `Item level ${n}`,
    count: (n: number) => `${n} ${n === 1 ? "look" : "looks"}`,
    setsLede: "Classic's armor sets this class can wear. Tap one to put the whole set on.",
    setsLoading: "Gathering the sets. The first time takes a few seconds.",
    noSets: "No sets fit. Try Any level.",
    pieces: (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`,
  },

  list: {
    title: "Punch list",
    lede: "Where each piece comes from. Tick them off as you get them.",
    empty: "Pick some pieces and they show up here.",
    loading: "Finding where it comes from",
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
    file: "transmog.png",
    open: "Open this outfit",
    openMore: "Change it, tick pieces off, or see it in 3D on Wowhead.",
  },

  footnote:
    "Item data and character lookups come from Blizzard's API. The 3D view and item sources are Wowhead's. Not made by or tied to either.",
} as const;
