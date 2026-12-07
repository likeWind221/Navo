export interface HttpHostConnection {
  readonly origin: string;
  readonly token: string;
}

export const HTTP_HOST_CONNECTION_CHANNEL = "navo:http-host-connection";
