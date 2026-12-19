// RGB values before the normal sky brightness control. Both renderers use the
// same three altitude stops and the same faint-to-bright Milky Way colours.
export type SkyPalette={
    id:string,zenith:number[],band:number[],horizon:number[],cloud:number[],core:number[]
}
const prince:SkyPalette={
    id:'prince',zenith:[17,30,85],band:[33,109,164],horizon:[245,149,91],
    cloud:[89,193,250],core:[255,181,81]
}
const kitty:SkyPalette={
    id:'kitty',zenith:[36,21,72],band:[111,68,142],horizon:[235,132,163],
    cloud:[189,134,242],core:[255,188,175]
}
export function skyPalette(style?:string){
    return style==='prince'?prince:style==='kitty'?kitty:undefined
}
