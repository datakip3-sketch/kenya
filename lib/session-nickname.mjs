import {createHash} from 'node:crypto';
// Display alias derived from an existing random, site-scoped session hash.
// The input hash is never returned to the dashboard.
const adjectives=['Blue','Calm','Golden','Quiet','Silver','Swift','Bright','Gentle','Amber','Clever','Sunny','Misty','Jade','Indigo','Copper','Ivory','Sage','Crimson','Violet','Coral','Olive','Aqua','Cloudy','Dawn','Dusk','Cobalt','Pearl','Maple','Cedar','Azure','Autumn','Spring'];
const nouns=['Lion','Eagle','Falcon','River','Acacia','Zebra','Hawk','Cedar','Otter','Robin','Fox','Heron','Finch','Panda','Koala','Sparrow','Dolphin','Gazelle','Owl','Crane','Lark','Willow','Birch','Lotus','Orchid','Fern','Pine','Reed','Star','Moon','Breeze','Cloud'];
export function sessionNickname(hash){
 if(typeof hash!=='string'||!/^[0-9a-f]{64}$/.test(hash))return 'Unnamed session';
 const b=createHash('sha256').update('datakip-display-name-v1:'+hash).digest();
 const number=b.readUInt32BE(2)%100000000;
 return adjectives[b[0]%adjectives.length]+' '+nouns[b[1]%nouns.length]+' '+String(number).padStart(8,'0');
}
