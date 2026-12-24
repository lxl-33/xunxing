import {rangeInput} from './config.js'

export const percent=(n:number)=>Math.round(n*100)+'%'

export function tuningSlider(id:string,enabled:boolean,value:number,min:number,max:number,step:number,
        format:(n:number)=>string,apply:(n:number)=>void,save:()=>void){
    const input=document.getElementById(id) as HTMLInputElement
    input.parentElement!.hidden=!enabled
    if(!enabled)return
    const output=document.getElementById(id+'-value')!
    rangeInput(input,{value,min,max,step},null)
    function show(){
        const n=input.valueAsNumber
        output.textContent=format(n)
        input.setAttribute('aria-valuetext',output.textContent)
        input.style.setProperty('--fill',(n-min)*100/(max-min)+'%')
    }
    show()
    input.oninput=()=>{show();apply(input.valueAsNumber)}
    input.onchange=save
}
