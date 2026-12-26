"use client";
import { useEffect } from "react";
export default function ServiceWorkerRegister(){
 useEffect(()=>{if(!("serviceWorker" in navigator))return;let cancelled=false;navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(error=>{if(!cancelled)console.warn("JARVIS offline shell registration failed",error)});return()=>{cancelled=true}},[]);
 return null;
}
