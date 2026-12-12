// These two internal IDs are used in old saves, wardrobe slots, per-character
// money, trail records and vehicles. Translate them at the presentation boundary.
export const castKey=id=>id==='Lucia'?'Mara':id==='Jason'?'Ellis':null;
export const displayName=id=>castKey(id)||id;

export const crewBank=who=>'company-'+displayName(who).toLowerCase().replaceAll(' ','-');
