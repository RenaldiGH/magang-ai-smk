// sistem sederhana buat manage daftar belanja
class DaftarBelanja {
  constructor() {
    this.items = [];
    this.total = 0;
  }

  tambah(nama, harga, qty = 1) {
    const item = { nama, harga, qty, subtotal: harga * qty };
    this.items.push(item);
    this.total += item.subtotal;
    return this;
  }

  hapus(nama) {
    const idx = this.items.findIndex(i => i.nama === nama);
    if (idx !== -1) {
      this.total -= this.items[idx].subtotal;
      this.items.splice(idx, 1);
    }
    return this;
  }

  diskon(persen) {    //tambah sendiri
    const diskon = (this.total * persen) / 100;
    this.total -= diskon;
    return this;
  }
  tampilkan() {
      this.items.forEach(i => {
          console.log(`${i.nama} x${i.qty} = Rp${i.subtotal}`);
        });
        console.log(`Total: Rp${this.total}`);
    }
}
