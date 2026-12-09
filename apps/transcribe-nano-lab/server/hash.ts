export async function sha256File(filePath: string): Promise<string> {
  const hasher = new Bun.CryptoHasher("sha256")
  hasher.update(await Bun.file(filePath).arrayBuffer())
  return hasher.digest("hex")
}
