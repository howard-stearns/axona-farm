import { AxonaPeer, AxonaDomain, NeuronNode, deriveIdentity, geoCellId, geoCellCenter, } from '@axona/protocol';
// FIXME: What is the right way to use Axona web transport. It doesn't seem to provide either a functioning export nor declare its dependencies.
import wrtc from '@roamhq/wrtc'; // FIXME: conditionalize this and the next.
globalThis.RTCPeerConnection = wrtc.RTCPeerConnection;
import { webTransport } from './node_modules/@axona/protocol/src/transport/web/index.js';
const { BigInt } = globalThis;

/* Example:
   const network = await P2PWebNetwork.create({lat: 37.468467587148844, lng: -122.25860595703126});
   ....
   await network.disconnect();
 */

export class P2PWebNetwork extends AxonaPeer {
  static async create({infoLogger = console.log, debugLogger,
		       lat, lng, identity, bridgeUrl = 'wss://bridge.axona.net',
		       synapseCount = 4, timeoutMs = 10e3}) {
    // Promise a ready-to-use network peer.
    const region = this.canonicalizeRegion(lat, lng);
    identity ||=  deriveIdentity(region); // By default, do not expose precise location.
    identity = await identity;

    const transport = webTransport({bridgeUrl, identity});
    await transport.start(identity.id);

    const node = new NeuronNode({lat: region.lat, lng: region.lng, id: BigInt('0x' + identity.id)});
    node.transport = transport;

    const domain   = new AxonaDomain({ k: 20 }); // FIXME: can't this be defaulted in AxonaPeer?

    const network = new this({domain, node, identity, transport});
    Object.assign(network, {infoLogger, debugLogger, identity});
    network.debug('created');
    await network.connect({synapseCount, timeoutMs});
    return network;
  }
  async connect({synapseCount = 4, timeoutMs = 10e3} = {}) {
    // Returned promise resolves when ready for use. Can be cycled through disconnect()/connect().
    await this.join();
    this.debug('joined', this.health().synaptomeSize);
    // FIXME: his is required to get good results. Shouldn't it be built in to join()?
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const size = this._node.synaptome.size;
      if (size >= synapseCount) break;
      await this.constructor.delay(200);
    }
    this.debug('waited', this.health().synaptomeSize);
  }
  async disconnect() { // Politely close network connection.
    const health = this.health();
    await this.leave();
    this.debug(`disconnected with ${health.peers.length} connections: [${health.peers}] and ${health.axonRoles.length} axons: [${health.axonRoles.map(role => role.topic)}]`);
    await this.stop();
  }

  static regionPublisher(lat, lng) {
    return geoCellId(lat, lng).toString(16).padStart(2, '0') + '0'.repeat(64);
  }
  static delay(ms, label = '', result) { // Promise result after ms milliseconds.
    return new Promise(resolve => setTimeout(resolve, ms, result));
  }
  static canonicalizeRegion(lat, lng) {
    // Answer a {lat, lng} that is the center of a top-level Axona region containing the given {lat, lng}.
    return geoCellCenter(geoCellId(lat, lng));
  }
  // TODO: Integrate with AxonaPeer's complex logging.
  debug(...rest) { // Add debug logspam.
    (this.debugLogger || this.infoLogger)?.(this.identity.id, ...rest);
  }
}
export default P2PWebNetwork;
