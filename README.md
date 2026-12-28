# Ağaçkabuğu Atölye Yönetimi

Next.js ve Prisma ile hazırlanmış Türkçe sipariş, üretim ve stok uygulaması. SQLite veritabanı proje klasöründeki `prisma/dev.db` dosyasında tutulur.

## Başlatma

```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```

Uygulama `http://localhost:3000` adresinde açılır. İlk `npm run db:seed` çalıştırmasında `agackabugu0@gmail.com` yönetici hesabı kurulur ve ilk parola terminalde bir kez gösterilir. Bu parola ilk girişte değiştirilir.

Ürün kataloğunda ürün ekleyebilir, silebilir ve stok miktarını güncelleyebilirsiniz. Siparişler üretim kuyruğuna eklenir; üretim ekranında Kesim, Montaj, Zımpara ve Cila aşamaları sırayla ilerletilir. Raporlar bugünkü ve ayın ilk gününden itibaren kaydedilen sipariş satışlarını gösterir.

## E-posta ile kullanıcı daveti

Yönetici olarak giriş yaptıktan sonra sol alttaki profil menüsünden **Yeni kullanıcı ekle** seçeneğini kullanın. Kullanıcıya rastgele geçici parola e-posta ile gönderilir ve ilk girişte parola değiştirmesi istenir.

Gönderim için `.env` dosyasına SMTP ayarlarını ekleyin. Gmail kullanıyorsanız `SMTP_USER` ve `SMTP_FROM` yönetici adresiniz olsun; `SMTP_PASS` hesabınızın uygulama parolası olmalı. Örnek alanlar `.env.example` dosyasındadır.

## Google Drive Excel yedeği

Ana yönetici, Google Cloud OAuth bilgilerini `.env` dosyasına ekledikten sonra **Yönetici paneli → Google Drive'ı bağla** yolundan Drive hesabını yetkilendirir. Uygulama `Ağaçkabuğu Yedekleri` klasörüne her gün 00:00'da `Agackabugu-Atolye-Yedegi-YYYY-MM-DD.xlsx` dosyasını yükler. Dosyada ürünler, siparişler, kullanıcılar ve atölye ayarları ayrı sayfalardadır.

Windows'taki `AgackabuguAtolyeDbBackup` görevi bu yüklemeyi her gün 00:00'da yapar; bilgisayar açık ve Windows oturumu etkin olmalıdır. El ile çalıştırmak için `powershell.exe -ExecutionPolicy Bypass -File scripts/daily-drive-backup.ps1` kullanın. Önceki yerel SQLite yedeklerini el ile almak için `python scripts/backup_db.py` çalıştırabilirsiniz.
