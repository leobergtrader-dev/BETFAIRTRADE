// Contrato comum: mock e real empurram atualizações para o mesmo OrderBook.
export interface StreamSource {
  start(): Promise<void>
  stop(): Promise<void>
}
