// A separate build, not an in-game toggle. Preview saves must never replace
// the regular journey, including when a browser shares storage for local files.
export const blockStudy = import.meta.env?.VITE_TRAVELLER === 'blocks';

// Both public files use the block cast. Art selection is independent of the
// legacy study save slot so a comparison build cannot migrate a journey.
export const blockCast = import.meta.env?.VITE_TRAVELLER !== 'sewn';
