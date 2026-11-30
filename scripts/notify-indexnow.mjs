const siteUrl = 'https://pomodoro.lifekpi.ru';
const key = 'ae14cae387472c08b654d8de7a45161b';
const keyLocation = `${siteUrl}/${key}.txt`;
const targetOrigin = new URL(siteUrl).origin;
const publicPages = ['/', '/en/', '/about/', '/en/about/', '/method/', '/en/method/'];

const args = process.argv.slice(2);
const sendAll = args.includes('--all');
const softFail = args.includes('--soft-fail');
const inputUrls = args.filter((arg) => !arg.startsWith('--'));
const urlsToSend = sendAll ? publicPages : inputUrls;

if (urlsToSend.length === 0) {
  console.error('Usage: npm run notify:indexnow -- /new-page/ /updated-page/');
  console.error('       npm run notify:indexnow:all');
  process.exit(1);
}

const urlList = urlsToSend.map((input) => {
  const url = new URL(input, siteUrl);
  if (url.origin !== targetOrigin) {
    throw new Error(`Only ${targetOrigin} URLs can be sent: ${input}`);
  }
  return url.href;
});

try {
  const response = await fetch('https://yandex.com/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: new URL(siteUrl).host,
      key,
      keyLocation,
      urlList,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`IndexNow returned ${response.status}: ${detail || response.statusText}`);
  }

  console.log(`IndexNow accepted ${urlList.length} URL(s):`);
  urlList.forEach((url) => console.log(`- ${url}`));
} catch (error) {
  if (!softFail) throw error;
  console.warn(`IndexNow was not sent yet: ${error instanceof Error ? error.message : String(error)}`);
  console.warn('The production build is ready. Publish dist, then the next build will notify IndexNow automatically.');
}
