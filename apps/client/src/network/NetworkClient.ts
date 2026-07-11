import { Client } from "@colyseus/sdk";
import { clientConfig } from "../app/config";
export class NetworkClient {
  readonly client = new Client(clientConfig.serverUrl);
}
