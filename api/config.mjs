import {ready,providers,json,env} from '../server/lib.mjs';
/* Sagt der Seite, ob Konto und Zaehlung verfuegbar sind */
export const GET=async()=>json({account:ready(),providers:ready()?providers():[],track:ready()&&!!env('TRACK_SECRET')});
