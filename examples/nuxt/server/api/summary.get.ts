// A slow API, so the placeholder shows for a moment.
export default defineEventHandler(async () => {
  await new Promise((resolve) => setTimeout(resolve, 900));
  return {
    text: 'Revenue reached $482,000 this quarter, up 12% on the last. Renewals brought in most of it, new customers the rest.',
  };
});
