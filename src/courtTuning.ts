import {writerModel} from "../server/court-models";

// Absolute offsets refer to the verified Q4_K_M file. Only trained F32 tensors change.
export const baseIntegrity="sha256-ahouttFWIr88loVyBjUbqX4a8Www16dO44lw5DTpQH4=";
export const tuningIntegrity="cl6ILCp+rTdas0IbadpX2Lo93VSA5GV3gUU565qKrkk=";

export async function tuneWriter(buffer:ArrayBuffer,patch:Uint8Array<ArrayBuffer>) {
  const digest=await crypto.subtle.digest("SHA-256",patch);
  if (writerModel.integrity!==baseIntegrity || btoa(String.fromCharCode(...new Uint8Array(digest)))!==tuningIntegrity)
    throw Error("Dialogue weights do not match");
  const view=new DataView(patch.buffer,patch.byteOffset,patch.length);
  const target=new Uint8Array(buffer);
  for(let i=0;i<patch.length;) {
    const offset=view.getUint32(i,true), size=view.getUint32(i+4,true);
    i+=8;
    target.set(patch.subarray(i,i+size),offset);
    i+=size;
  }
}
