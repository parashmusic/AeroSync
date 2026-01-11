
import { NativeModules, NativeEventEmitter } from "react-native";
const { WifiDirectModule } = NativeModules;
const emitter = new NativeEventEmitter(WifiDirectModule);

export default {
  discoverPeers: () => WifiDirectModule.discoverPeers(),
  connect: (address: string) => WifiDirectModule.connect(address),
  sendMessage: (address: string, msg: string) => WifiDirectModule.sendMessage(address, msg),
  onMessageReceived: (cb: any) => emitter.addListener("MessageReceived", cb),
  onPeersDiscovered: (cb: any) => emitter.addListener("PeersDiscovered", cb),
  onConnectionInfo: (cb: any) => emitter.addListener("ConnectionInfo", cb),
};
