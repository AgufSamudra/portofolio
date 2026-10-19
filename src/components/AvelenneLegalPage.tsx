import { useEffect, type ReactNode } from "react"
import { ArrowLeft, ArrowUpRight, FileText, ShieldCheck, Trash2 } from "lucide-react"

import {
  avelenneLegalFacts,
  avelenneLegalMissingFacts,
} from "@/content/avelenne-legal"

const legalPages = [
  {
    href: "/avelenne/privacy-policy",
    label: "Kebijakan Privasi",
    title: "Kebijakan Privasi Avelenne",
    icon: ShieldCheck,
  },
  {
    href: "/avelenne/terms-of-service",
    label: "Ketentuan Layanan",
    title: "Ketentuan Layanan Avelenne",
    icon: FileText,
  },
  {
    href: "/avelenne/data-deletion",
    label: "Penghapusan Data",
    title: "Permintaan Penghapusan Data Avelenne",
    icon: Trash2,
  },
] as const

function LegalSection({
  number,
  title,
  children,
}: {
  number: string
  title: string
  children: ReactNode
}) {
  return (
    <section className="border-t border-white/10 py-8 first:border-t-0 first:pt-0">
      <div className="grid gap-3 sm:grid-cols-[3rem_minmax(0,1fr)] sm:gap-5">
        <span className="text-sm font-semibold tracking-[0.15em] text-cyan-300">
          {number}
        </span>
        <div>
          <h2 className="text-xl font-semibold text-white md:text-2xl">{title}</h2>
          <div className="mt-4 space-y-4 text-sm leading-7 text-zinc-300 md:text-base">
            {children}
          </div>
        </div>
      </div>
    </section>
  )
}

function LegalFact({ label, value }: { label: string; value: string | null }) {
  return (
    <p>
      <strong className="text-zinc-100">{label}:</strong>{" "}
      {value ? (
        value
      ) : (
        <span className="font-medium text-amber-200">Belum dikonfirmasi; wajib dilengkapi sebelum publikasi final.</span>
      )}
    </p>
  )
}

function DraftNotice() {
  const contactEmail = avelenneLegalFacts.officialSupportEmail ?? avelenneLegalFacts.portfolioContactEmail

  return (
    <aside className="rounded-2xl border border-amber-300/30 bg-amber-300/[0.08] p-5 md:p-6" aria-label="Status dokumen">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 rounded-lg bg-amber-300/10 p-2 text-amber-200">
          <FileText className="size-5" />
        </span>
        <div>
          <p className="font-semibold text-amber-100">Draf publik — perlu dilengkapi sebelum diajukan ke Meta</p>
          <p className="mt-2 text-sm leading-6 text-zinc-300">
            Proyek portofolio ini tidak memuat implementasi backend atau rincian operasional Avelenne. Informasi yang belum tersedia dicantumkan sebagai hal yang perlu dikonfirmasi, bukan sebagai fakta final.
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-2 border-t border-amber-200/15 pt-4 sm:grid-cols-2">
        <LegalFact label="Pihak pengelola resmi" value={avelenneLegalFacts.legalOperatorName} />
        <LegalFact label="Kontak resmi dukungan" value={avelenneLegalFacts.officialSupportEmail} />
      </div>
      <div className="mt-5 border-t border-amber-200/15 pt-4">
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-amber-100/80">Lengkapi sebelum publikasi final</p>
        <ul className="mt-3 grid gap-2 text-sm leading-6 text-zinc-300 sm:grid-cols-2">
          {avelenneLegalMissingFacts.map((fact) => (
            <li key={fact} className="flex gap-2">
              <span className="text-amber-200" aria-hidden="true">•</span>
              <span>{fact}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-6 text-zinc-400">
          {avelenneLegalFacts.officialSupportEmail ? "Kontak dukungan Avelenne:" : "Kontak publik portofolio yang belum dikonfirmasi sebagai kontak Avelenne:"}{" "}
          <a className="font-medium text-cyan-200 underline decoration-cyan-200/40 underline-offset-4 hover:text-white" href={`mailto:${contactEmail}`}>{contactEmail}</a>
        </p>
      </div>
    </aside>
  )
}

function LegalNavigation({ currentPath }: { currentPath: string }) {
  return (
    <nav aria-label="Dokumen legal Avelenne" className="flex flex-wrap gap-2">
      {legalPages.map((page) => {
        const Icon = page.icon
        const active = currentPath === page.href

        return (
          <a
            key={page.href}
            href={page.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${active ? "border-cyan-200 bg-cyan-200 text-zinc-950" : "border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/20 hover:bg-white/10 hover:text-white"}`}
          >
            <Icon className="size-4" />
            {page.label}
          </a>
        )
      })}
    </nav>
  )
}

function PrivacyPolicy() {
  return (
    <>
      <LegalSection number="01" title="Ruang lingkup dan data yang dapat diproses">
        <p>Avelenne adalah layanan dengan dasbor di dash.agufsamudra.my.id dan API di api.agufsamudra.my.id. Bagian ini mencakup data yang dimasukkan atau dihasilkan ketika fitur terkait digunakan; data yang tidak dikumpulkan oleh implementasi Avelenne tidak termasuk dalam uraian ini.</p>
        <ul className="list-disc space-y-2 pl-5 marker:text-cyan-300">
          <li><strong className="text-zinc-100">Akun:</strong> informasi identitas dan kredensial akun yang diperlukan untuk membuat akun, masuk, dan mengelola akses. Rincian kolom akun mengikuti formulir yang benar-benar tersedia.</li>
          <li><strong className="text-zinc-100">Klinik dan staf:</strong> informasi profil atau operasional klinik serta identitas, peran, dan akses staf yang dimasukkan oleh klinik.</li>
          <li><strong className="text-zinc-100">Pelanggan atau pasien:</strong> informasi kontak dan informasi layanan yang dimasukkan klinik untuk menjalankan fitur Avelenne. Klinik bertanggung jawab memastikan informasi yang dimasukkan memang diperlukan dan dapat diproses.</li>
          <li><strong className="text-zinc-100">Booking:</strong> informasi yang diperlukan untuk membuat dan mengelola janji, seperti detail layanan, jadwal, status, dan pihak terkait jika fitur booking digunakan.</li>
          <li><strong className="text-zinc-100">Transaksi:</strong> informasi transaksi yang tersedia pada fitur yang digunakan, misalnya rincian, status, atau referensi transaksi. Avelenne tidak menyatakan memproses nomor kartu, kredensial perbankan, atau data pembayaran lain kecuali implementasi dan penyedia pembayaran yang digunakan telah dikonfirmasi.</li>
          <li><strong className="text-zinc-100">Pesan:</strong> isi atau metadata pesan yang dikirim melalui fitur komunikasi Avelenne atau integrasi yang diaktifkan, sejauh pesan tersebut diteruskan atau disimpan oleh sistem.</li>
        </ul>
        <LegalFact label="Inventaris kategori dan field yang terverifikasi" value={avelenneLegalFacts.verifiedDataInventory} />
        <p>Jenis dan rincian data di atas dapat berbeda menurut fitur, pengaturan klinik, dan integrasi yang benar-benar diaktifkan. Jangan memasukkan informasi yang tidak dibutuhkan untuk layanan.</p>
      </LegalSection>

      <LegalSection number="02" title="Tujuan pemrosesan">
        <p>Data digunakan sejauh diperlukan untuk menyediakan fitur Avelenne yang dipakai, termasuk mengelola akun dan hak akses, profil klinik dan staf, booking, catatan transaksi pada fitur terkait, serta komunikasi yang diminta pengguna. Data juga dapat digunakan untuk menjaga keamanan dan kestabilan layanan, menanggapi permintaan bantuan, dan memenuhi kewajiban yang berlaku bagi pengelola layanan.</p>
        <p>Rincian tujuan tambahan seperti analitik, pemasaran, atau pelatihan model tidak diklaim dalam kebijakan ini. Jika salah satunya benar-benar dilakukan, tujuan dan dasar pemrosesannya perlu dijelaskan sebelum dokumen ini dipublikasikan sebagai versi final.</p>
      </LegalSection>

      <LegalSection number="03" title="WhatsApp, Instagram, dan layanan pihak ketiga">
        <p>Jika integrasi WhatsApp atau Instagram tersedia dan dihubungkan oleh pengguna, Avelenne dapat mengirim atau menerima informasi yang diperlukan untuk tindakan yang diminta melalui integrasi tersebut. Pertukaran data harus mengikuti izin, konfigurasi, dan kemampuan fitur yang benar-benar diterapkan. Rincian cakupan yang perlu dicantumkan:</p>
        <LegalFact label="Data dan izin integrasi WhatsApp" value={avelenneLegalFacts.whatsappDataScope} />
        <LegalFact label="Data dan izin integrasi Instagram" value={avelenneLegalFacts.instagramDataScope} />
        <p>WhatsApp, Instagram, dan penyedia terkait memproses data menurut ketentuan dan kebijakan privasi mereka sendiri. Avelenne tidak mengklaim cakupan izin, data yang diakses, atau penyimpanan oleh Meta sebelum konfigurasi integrasi sebenarnya dikonfirmasi. Putuskan koneksi melalui pengaturan yang tersedia pada Avelenne atau platform terkait jika fitur tersebut mendukungnya.</p>
      </LegalSection>

      <LegalSection number="04" title="Penyimpanan, akses, dan pembagian data">
        <p>Data yang diperlukan untuk fitur Avelenne dapat disimpan atau diproses pada sistem layanan dan server yang mendukung API serta dasbor. Detail penyimpanan yang perlu dicantumkan setelah dikonfirmasi:</p>
        <LegalFact label="Penyedia hosting atau penyimpanan" value={avelenneLegalFacts.storageProvider} />
        <LegalFact label="Lokasi penyimpanan" value={avelenneLegalFacts.storageRegion} />
        <p>Akses data klinik dapat diberikan kepada akun klinik atau staf sesuai fungsi dan pengaturan akses yang tersedia. Data juga dapat diteruskan kepada pihak ketiga ketika pengguna mengaktifkan integrasi atau meminta fungsi yang memerlukannya. Detail yang perlu dilengkapi dari konfigurasi produksi:</p>
        <LegalFact label="Penyedia layanan atau subprosesor" value={avelenneLegalFacts.serviceProviders} />
        <LegalFact label="Peran Avelenne dan klinik terhadap data pelanggan atau pasien" value={avelenneLegalFacts.dataHandlingRoles} />
      </LegalSection>

      <LegalSection number="05" title="Retensi dan penghapusan">
        <p>Data disimpan selama dibutuhkan untuk menyediakan fitur yang digunakan dan menangani kebutuhan operasional terkait. Rincian retensi yang perlu ditetapkan:</p>
        <LegalFact label="Masa retensi" value={avelenneLegalFacts.retentionPeriod} />
        <LegalFact label="Pengecualian atau masa simpan wajib" value={avelenneLegalFacts.deletionExceptions} />
        <p>Pengguna dapat meminta penghapusan akun atau data melalui prosedur pada halaman <a className="font-medium text-cyan-200 underline underline-offset-4" href="/avelenne/data-deletion">Penghapusan Data</a>. Setelah kewenangan pemohon diverifikasi, pengelola perlu meninjau cakupan permintaan dan menjelaskan data yang dapat dihapus atau harus tetap disimpan. Waktu penyelesaian perlu ditetapkan sebelum publikasi final.</p>
        <LegalFact label="Perkiraan waktu penanganan permintaan" value={avelenneLegalFacts.deletionProcessingTime} />
      </LegalSection>

      <LegalSection number="06" title="Tanggung jawab klinik dan kontak">
        <p>Klinik perlu menyampaikan pemberitahuan privasi yang sesuai kepada staf dan pelanggan atau pasien sebelum memasukkan data mereka, membatasi akses internal, serta hanya memasukkan data yang diperlukan untuk tujuan layanan. Permintaan terkait data pelanggan atau pasien sebaiknya disampaikan terlebih dahulu kepada klinik yang memasukkan data tersebut.</p>
        {avelenneLegalFacts.officialSupportEmail ? (
          <p>Untuk pertanyaan tentang privasi Avelenne, hubungi <a className="font-medium text-cyan-200 underline underline-offset-4" href={`mailto:${avelenneLegalFacts.officialSupportEmail}`}>{avelenneLegalFacts.officialSupportEmail}</a>.</p>
        ) : (
          <p>Untuk pertanyaan tentang privasi Avelenne, kontak resmi dukungan perlu dikonfirmasi. Kontak publik portofolio yang tersedia tercantum pada status draf di atas.</p>
        )}
      </LegalSection>
    </>
  )
}

function TermsOfService() {
  return (
    <>
      <LegalSection number="01" title="Penggunaan layanan">
        <p>Avelenne dapat digunakan untuk mengelola akun, klinik, staf, booking, transaksi, dan komunikasi melalui fitur yang disediakan serta diaktifkan. Pengguna harus memberikan informasi yang benar, menjaga kerahasiaan akses akunnya, menggunakan layanan sesuai hukum dan hak pihak lain, serta tidak mencoba mengganggu, mengakses tanpa izin, atau menyalahgunakan sistem.</p>
        <p>Fitur yang tersedia dapat bergantung pada jenis akun, konfigurasi klinik, integrasi, dan langganan yang berlaku. Hindari memasukkan informasi pelanggan atau pasien yang tidak diperlukan.</p>
      </LegalSection>

      <LegalSection number="02" title="Tanggung jawab pengguna dan klinik">
        <p>Klinik bertanggung jawab atas keakuratan data klinik, staf, pelanggan atau pasien, booking, transaksi, dan pesan yang dimasukkan oleh pihaknya; pengaturan hak akses staf; serta pemberitahuan dan izin yang diperlukan sebelum data orang lain diproses melalui Avelenne.</p>
        <p>Klinik juga bertanggung jawab atas keputusan operasional dan tindak lanjut kepada pelanggannya. Avelenne tidak menggantikan kewajiban klinik untuk memeriksa catatan atau hasil proses yang ditampilkan dan memastikan penggunaan layanan sesuai aturan yang berlaku.</p>
      </LegalSection>

      <LegalSection number="03" title="Langganan dan pembayaran">
        <p>Jika fitur berlangganan ditawarkan, sebelum berlangganan pengguna harus menerima informasi tentang harga, masa atau siklus langganan, fitur atau batas penggunaan yang termasuk, cara pembayaran, perpanjangan, dan pembatalan yang berlaku untuk penawaran tersebut.</p>
        <p>Informasi harga dan syarat langganan Avelenne tidak ditetapkan di halaman ini. Ikuti informasi pada penawaran atau proses pembayaran resmi Avelenne setelah rinciannya dikonfirmasi. Jangan anggap halaman ini sebagai janji harga, ketersediaan fitur, atau pengembalian dana.</p>
        <LegalFact label="Ketentuan langganan yang berlaku" value={avelenneLegalFacts.subscriptionTerms} />
      </LegalSection>

      <LegalSection number="04" title="Integrasi pihak ketiga">
        <p>Integrasi dengan WhatsApp, Instagram, penyedia pembayaran, atau layanan lain hanya berlaku jika fitur tersebut benar-benar disediakan dan dihubungkan. Pengguna perlu memberi izin yang diminta, menjaga akun pihak ketiga, dan mengikuti ketentuan layanan serta kebijakan privasi penyedia masing-masing.</p>
        <p>Ketersediaan integrasi dapat bergantung pada layanan pihak ketiga. Cakupan integrasi Avelenne, izin yang diminta, serta dampak ketika penyedia mengubah atau menghentikan layanannya harus dijelaskan berdasarkan implementasi aktual sebelum dokumen ini menjadi final.</p>
      </LegalSection>

      <LegalSection number="05" title="Ketersediaan, perubahan, dan penghentian">
        <p>Pengguna dapat menghentikan penggunaan layanan dengan mengikuti cara yang disediakan di Avelenne atau menghubungi kanal dukungan resmi. Jika pengelola perlu membatasi atau menghentikan akses, informasi dan proses yang berlaku harus disampaikan kepada pengguna sesuai keadaan dan ketentuan yang berlaku.</p>
        <p>Tidak ada tingkat ketersediaan, waktu respons dukungan, masa pemberitahuan, atau jaminan kontinuitas tertentu yang ditetapkan oleh dokumen ini. Perubahan fitur, langganan, dan penanganan data setelah penghentian harus mengikuti pemberitahuan dan Kebijakan Privasi Avelenne yang telah dilengkapi.</p>
      </LegalSection>

      <LegalSection number="06" title="Kontak">
        {avelenneLegalFacts.officialSupportEmail ? (
          <p>Untuk pertanyaan tentang penggunaan, langganan, atau penghentian layanan, hubungi <a className="font-medium text-cyan-200 underline underline-offset-4" href={`mailto:${avelenneLegalFacts.officialSupportEmail}`}>{avelenneLegalFacts.officialSupportEmail}</a>.</p>
        ) : (
          <p>Untuk pertanyaan tentang penggunaan, langganan, atau penghentian layanan, gunakan kontak dukungan resmi Avelenne setelah alamatnya dikonfirmasi. Kontak publik yang ditemukan di portofolio dicantumkan di bagian status draf dan belum diverifikasi sebagai kontak dukungan produk.</p>
        )}
      </LegalSection>
    </>
  )
}

function DataDeletion() {
  const contactEmail = avelenneLegalFacts.officialSupportEmail ?? avelenneLegalFacts.portfolioContactEmail

  return (
    <>
      <LegalSection number="01" title="Siapa yang dapat mengajukan">
        <p>Pemilik akun dapat meminta penghapusan akun dan data miliknya. Admin klinik dapat meminta peninjauan data klinik serta akun staf yang berada dalam kewenangannya. Pelanggan atau pasien yang datanya dimasukkan oleh klinik sebaiknya menghubungi klinik tersebut terlebih dahulu; Avelenne dapat memerlukan konfirmasi dari klinik sebelum bertindak atas data yang dikelola untuk klinik.</p>
        <p>Jangan mengirim kata sandi, kode OTP, token, kunci API, atau rincian kesehatan dalam permintaan awal.</p>
      </LegalSection>

      <LegalSection number="02" title="Langkah mengajukan permintaan">
        <ol className="list-decimal space-y-3 pl-5 marker:font-semibold marker:text-cyan-300">
          <li>Kirim permintaan dari alamat email yang terhubung dengan akun, atau minta admin klinik mengirimnya dari kanal kontak terdaftar.</li>
          <li>Sebutkan bahwa permintaan ditujukan untuk Avelenne dan jelaskan apakah yang diminta adalah penutupan akun, penghapusan data klinik, akun staf, data pelanggan atau pasien, booking, transaksi, pesan, atau cakupan lain.</li>
          <li>Sertakan identitas minimum untuk menemukan data: email atau ID akun, nama klinik, peran Anda di klinik, serta rentang tanggal atau referensi catatan bila diperlukan.</li>
          <li>Tanggapi permintaan verifikasi melalui kanal terdaftar. Pengelola dapat meminta bukti kewenangan tambahan yang proporsional sebelum mengubah atau menghapus data.</li>
        </ol>
      </LegalSection>

      <LegalSection number="03" title="Verifikasi dan penanganan">
        <p>Permintaan perlu diverifikasi untuk melindungi akun dan data pihak lain. Verifikasi dapat dilakukan dengan mencocokkan alamat email atau akun terdaftar, peran admin klinik, dan informasi permintaan yang tidak sensitif. Jangan pernah mengirim kata sandi, OTP, token, atau rahasia akses.</p>
        <p>Setelah verifikasi, pengelola meninjau cakupan permintaan, termasuk data yang dibuat atau dikendalikan klinik dan catatan yang mungkin perlu dipertahankan berdasarkan kewajiban yang berlaku. Waktu proses dan pengecualian penyimpanan belum dikonfirmasi. Pengelola harus memberi tahu pemohon mengenai hasil dan data yang tidak dapat dihapus beserta alasannya.</p>
        <LegalFact label="Perkiraan waktu penanganan" value={avelenneLegalFacts.deletionProcessingTime} />
      </LegalSection>

      <LegalSection number="04" title="Kanal permintaan dan status">
        <p>{avelenneLegalFacts.officialSupportEmail ? "Kirim permintaan ke alamat dukungan resmi Avelenne:" : "Alamat dukungan resmi Avelenne belum dikonfirmasi. Kontak publik portofolio yang tersedia adalah"}{" "}<a className="font-medium text-cyan-200 underline decoration-cyan-200/40 underline-offset-4 hover:text-white" href={`mailto:${contactEmail}`}>{contactEmail}</a>{avelenneLegalFacts.officialSupportEmail ? "." : "; alamat tersebut belum dikonfirmasi sebagai kanal resmi Avelenne. Sebelum menggunakan alur ini untuk permintaan pengguna, pengelola harus mengesahkan alamat tersebut."}</p>
        <p>Hindari menyertakan dokumen identitas atau informasi pelanggan/pasien yang sensitif kecuali pengelola meminta bukti yang diperlukan melalui cara yang aman. Jangan ajukan halaman ini ke Meta sebelum kanal permintaan dan proses penghapusan benar-benar siap.</p>
      </LegalSection>
    </>
  )
}

export function AvelenneLegalPage({ path }: { path: string }) {
  const page = legalPages.find((item) => item.href === path) ?? legalPages[0]
  const PageIcon = page.icon

  useEffect(() => {
    const previousTitle = document.title
    document.title = `${page.title} | Avelenne`
    return () => {
      document.title = previousTitle
    }
  }, [page.title])

  return (
    <article className="mx-auto w-full max-w-5xl px-5 py-12 md:py-20">
      <div className="mb-9">
        <a href="/" className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white">
          <ArrowLeft className="size-4" />
          Portofolio Gufranaka Samudra
        </a>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-end">
        <div>
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">Avelenne · Informasi Legal</p>
          <div className="flex items-start gap-4">
            <span className="mt-1 rounded-xl border border-cyan-300/20 bg-cyan-300/10 p-3 text-cyan-200">
              <PageIcon className="size-6" />
            </span>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl md:text-5xl">{page.title}</h1>
              <p className="mt-4 max-w-2xl leading-7 text-zinc-400">Informasi untuk pengguna Avelenne di dash.agufsamudra.my.id dan api.agufsamudra.my.id.</p>
            </div>
          </div>
        </div>
        <p className="text-sm leading-6 text-zinc-500">Draf diperbarui 19 Oktober 2026<br />Berlaku setelah ditinjau dan dilengkapi oleh pengelola Avelenne.</p>
      </div>

      <div className="mt-8">
        <LegalNavigation currentPath={path} />
      </div>

      <div className="mt-8">
        <DraftNotice />
      </div>

      <div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-8 md:p-10">
        {path === "/avelenne/privacy-policy" ? (
          <PrivacyPolicy />
        ) : path === "/avelenne/terms-of-service" ? (
          <TermsOfService />
        ) : (
          <DataDeletion />
        )}
      </div>

      <div className="mt-8 flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.025] p-5 sm:flex-row sm:items-center">
        <p className="text-sm leading-6 text-zinc-400">Dokumen lainnya terkait layanan Avelenne</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {legalPages.filter((item) => item.href !== path).map((item) => (
            <a key={item.href} href={item.href} className="inline-flex items-center gap-1.5 font-medium text-cyan-200 transition hover:text-white">
              {item.label}<ArrowUpRight className="size-3.5" />
            </a>
          ))}
        </div>
      </div>
    </article>
  )
}
