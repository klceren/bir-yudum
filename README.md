# Bir Yudum 💗

Ravziss'e özel su takip uygulaması. iPhone'da Safari'den açılıp ana ekrana eklenir, internetsiz çalışır.

## 1. Darlama bildirimleri için sunucu (bir kez)

Uygulama kapalıyken bildirim gönderebilmek için küçük, ücretsiz bir Cloudflare Worker kullanılır. Bunu yayından
**önce** kurarsan tek seferde biter. Kurmazsan uygulama yine çalışır, yalnızca darlama bildirimleri açılamaz.

1. [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up) adresinde ücretsiz hesap aç, e-postanı doğrula.
2. Bu klasörde çalıştır:

   ```powershell
   npm run sunucu:kur
   ```

3. Tarayıcıda açılan sayfada izin ver. Terminal `workers.dev` alt adı sorarsa **y** de ve bir ad yaz (ör. `bir-yudum-kaan`).
4. "Sunucu çalışıyor" yazınca tamam. Adres `bildirim-ayari.json` dosyasına kendiliğinden yazılır.

Uygulamayı zaten yayınladıysan bu dosyayı da GitHub'a göndermen gerekir:
`git add .`, `git commit -m "Bildirimler"`, `git push`.

## 2. GitHub Pages'te yayınlama

1. [github.com/new](https://github.com/new) adresinde `bir-yudum` adında **Public** bir depo oluştur. README ekleme, boş kalsın.
   Ücretsiz hesapta Pages yalnızca herkese açık depolarda çalışır.
2. Depoda **Settings → Pages → Source** kısmından **GitHub Actions** seç.
3. Bu klasörde bir terminal aç ve sırayla çalıştır (`KULLANICI` yerine GitHub kullanıcı adın):

   ```powershell
   git init -b main
   git config user.name "Kaan"
   git config user.email "KULLANICI@users.noreply.github.com"
   git add .
   git commit -m "Bir Yudum"
   git remote add origin https://github.com/KULLANICI/bir-yudum.git
   git push -u origin main
   ```

4. Depodaki **Actions** sekmesinde "Yayınla" işi yeşil olunca uygulama hazır:
   `https://KULLANICI.github.io/bir-yudum/`

> **Gizlilik:** Depo ve site herkese açıktır. Adresi bilen herkes mesajları okuyabilir.
> Ravziss'in su kayıtları ve kendi eklediği mesajlar ise yalnızca onun telefonunda durur.

## 3. iPhone'da kurulum

1. Adresi **Safari** ile aç.
2. **Paylaş** düğmesine, sonra **Ana Ekrana Ekle**'ye dokun ve **Ekle** de.
3. Bundan sonra hep ana ekrandaki **Bir Yudum** simgesinden aç. Safari'deki sayfa ile ana ekrandaki uygulama ayrı
   kayıt tutar.
4. İnternetsiz kullanmadan önce uygulamayı bir kez internet varken simgesinden aç ve birkaç saniye bekle.

## 4. Bildirimleri açma

1. Uygulamayı **ana ekrandaki simgeden** aç (iOS 16.4 veya üstü).
2. **Ayarlar → Darlama bildirimleri → Bildirimleri aç** de ve izin ver.
3. **Deneme gönder** ile kontrol et.

Nasıl çalışır:

- Son suyun üstünden seçilen süre geçince ilk, sakin mesaj gelir.
- İçilmezse 15 dakikada bir (değiştirilebilir) bir üst sinir seviyesinden mesaj gelir. Son seviye, içilene kadar tekrar eder.
- "İçtim!" deyince seviye sıfırlanır. Uyku saatlerinde ve günlük hedef tamamlanınca susar, sabah sakin başlar.
- Seviyeler aynı ekrandan düzenlenir, eklenir, silinir. Kaan hazır mesajları `sinir-mesajlari.json` dosyasından
  değiştirebilir; telefonda düzenleme yapıldıysa telefondaki geçerli olur.
- İnternet yokken "İçtim!" denirse sunucu bunu bağlantı gelip uygulama açılınca öğrenir, arada bildirim gelebilir.

Sunucuda yalnızca bildirim adresi, son içme anı, hatırlatma ayarları, saat dilimi, mesajlar ve hedefin tamamlanıp
tamamlanmadığı durur. **Kapat** deyince silinir.

### Takvim hatırlatmaları (sunucusuz seçenek)

Darlama bildirimlerini kullanıyorsan bunu kurma, ikisi birden gelir.

1. iPhone Takvim uygulamasında **Takvimler → Takvim Ekle** ile **Bir Yudum** adında ayrı bir takvim oluştur.
2. Uygulamada **Ayarlar → Takvim hatırlatmaları → Takvim dosyasını aç**'a bas, etkinliklerin tümünü **Bir Yudum** takvimine ekle.
3. Ayarı değiştirirsen önce eski Bir Yudum takvimini sil, sonra yeniden kur. Yoksa hatırlatmalar iki kez gelir.

Takvim hatırlatmaları su içince sıfırlanmaz ve uygulamadan kapatılamaz. Kapatmak için takvimi sil.

## 5. Kaan uzaktan nasıl mesaj ekler?

GitHub'da `messages.json` dosyasını aç, kalem simgesine bas, yeni satırı ekle ve **Commit changes** de:

```json
[
  "İlk mesaj",
  "Yeni mesajım ❤️"
]
```

Son satır dışında her satırın sonunda virgül olmalı. Birkaç dakika sonra, Ravziss uygulamayı internet varken açınca
mesaj gelir. Dosyada yazım hatası varsa yayın durur (Actions sekmesinde kırmızı görünür), eski sürüm çalışmaya devam eder.
Telefonda yapılan ekleme, düzenleme ve silmeler bundan etkilenmez.

## 6. Gerçek iPhone'da denenmesi gerekenler

Bunlar bilgisayarda doğrulanamadı:

- [ ] **Deneme gönder** deyince bildirim geliyor mu? Uygulama kapalıyken ve ekran kilitliyken de geliyor mu?
- [ ] Vakti geçince 15 dakikada bir, gittikçe sinirlenerek geliyor mu? "İçtim!" deyince kesiliyor mu?
- [ ] `.ics` dosyası **Safari'de** takvim ekleme ekranını açıyor mu?
- [ ] `.ics` dosyası **ana ekrandaki uygulamadan** açılıyor mu? Açılmazsa "Takvim açılmadı mı?" altındaki yollar
      (Safari'de aç, paylaş) çalışıyor mu? "Safari'de aç" iOS 17 veya üstünü gerektirebilir.
- [ ] Eklerken ayrı "Bir Yudum" takvimi seçilebiliyor mu?
- [ ] Alarmlar eklendikten sonra duruyor ve saatinde çalıyor mu? (Sessiz mod ve Odak ayarları etkileyebilir.)
- [ ] Ana ekran simgesi, çentik ve alt çubuk boşlukları doğru mu?
- [ ] Uçak modunda ana ekrandan açılıyor mu?
- [ ] Yedek al / yedek yükle, Dosyalar uygulamasıyla çalışıyor mu?
- [ ] Su sesi duyuluyor mu? (Sessiz anahtarı kapatabilir.)

## Geliştirme

```powershell
npm install
npm run dev
npm test
npm run build
```

| Yer | İçerik |
|---|---|
| `messages.json` | Kaan'ın mesajları |
| `src/lib/` | Su kaydı, mesaj, takvim, istatistik, saklama |
| `src/components/` | Ekranlar |
| `src/sw.template.js` | Çevrimdışı çalışma |
| `sinir-mesajlari.json` | Hazır sinir seviyesi mesajları |
| `worker/` | Bildirim sunucusu |
| `tests/` | Testler |
| `.github/workflows/deploy.yml` | Otomatik test ve yayın |
