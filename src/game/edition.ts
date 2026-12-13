// A separate build, not an in-game toggle. Preview saves must never replace
// the regular journey, including when a browser shares storage for local files.
export const blockStudy = import.meta.env?.VITE_TRAVELLER === 'blocks';
