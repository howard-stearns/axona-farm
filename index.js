import process from 'node:process';
import { P2PWebNetwork } from './p2pWebNetwork.js';

process.title = `axona-starting`;
const network = await P2PWebNetwork.create({lat: 37.468467587148844, lng: -122.25860595703126});
process.title = `axona-${network.identity.id}`;

//console.log(network._transport);

process.on('SIGINT', async () => { // Leave the network politely.
  console.log(process.title, 'Shutdown for Ctrl+C');
  await network.disconnect();
  process.exit(0);
});
