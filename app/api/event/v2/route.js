import {handleEvent,OPTIONS as preflight} from '../../../../lib/event-handler';
export const runtime='nodejs';
export function OPTIONS(req){return preflight(req);}
export function POST(req){return handleEvent(req,true);}
