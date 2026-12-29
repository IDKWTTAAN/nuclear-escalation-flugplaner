import {ready,providers,json} from '../server/lib.mjs';
/* Sagt der Seite, ob Konto und Zaehlung verfuegbar sind */
export const GET=async()=>json({account:ready(),providers:ready()?providers():[],track:ready()});
