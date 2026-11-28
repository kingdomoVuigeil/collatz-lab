const BLOCK_SIZE = 512;

// Sealed blocks are immutable, browser-managed Blobs. Only the open block and
// the requested page need to exist as JavaScript result objects.
export class SessionLog {
  constructor() {
    this.blocks = [];
    this.tail = [];
    this.length = 0;
  }

  append(rows) {
    for (const row of rows) {
      this.tail.push(row);
      this.length++;
      if (this.tail.length === BLOCK_SIZE) {
        this.blocks.push(new Blob([JSON.stringify(this.tail.map(item =>
          item.status === "reached" ? [item.start, item.steps] : [item.start, item.steps, item.status]
        ))]));
        this.tail = [];
      }
    }
  }

  async page(end, size) {
    const first = Math.max(0, end - size);
    const rows = [];
    for (let index = first; index < end;) {
      const block = Math.floor(index / BLOCK_SIZE);
      const offset = index % BLOCK_SIZE;
      const count = Math.min(end - index, BLOCK_SIZE - offset);
      let slice;
      if (block === this.blocks.length) {
        slice = this.tail.slice(offset, offset + count);
      } else {
        const data = JSON.parse(await this.blocks[block].text());
        slice = data.slice(offset, offset + count).map(([start, steps, status = "reached"]) =>
          ({ start, steps, status })
        );
      }
      for (const record of slice) rows.push({ ...record, id: ++index });
    }
    return rows.reverse();
  }
}
