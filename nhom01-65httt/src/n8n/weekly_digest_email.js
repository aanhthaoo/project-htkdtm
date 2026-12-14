function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function textItems(values) {
  return Array.isArray(values) ? values.map(cleanText).filter(Boolean) : [];
}

function section(title, items) {
  const content = items.length ? items.map((item) => `- ${item}`).join("\n") : "Chưa có dữ liệu.";
  return `${title}\n${content}`;
}

function modelSection(title, values, baseline) {
  const comparison = cleanText(baseline);
  if (!comparison) return `${title}\nChưa có dữ liệu đối chiếu với mô hình cơ sở.`;
  return `${section(title, textItems(values))}\nMô hình cơ sở: ${comparison}`;
}

function headlines(news) {
  if (!Array.isArray(news)) return [];
  return news
    .filter((article) => cleanText(article?.title))
    .map((article) => [article.title.trim(), cleanText(article.source), cleanText(article.url)]
      .filter(Boolean)
      .join(" · "));
}

return $input.all().map((item, index) => {
  const digest = $("Lấy nội dung bản tin").itemMatching(index).json.body ?? {};
  const { entity_code: entityCode } = $("Tách từng đối tượng bản tin").itemMatching(index).json.trigger;
  const { date } = $("Ghi ngày bản tin").itemMatching(index).json;
  const name = cleanText(digest.entity_name);
  const label = name ? `${name} (${entityCode})` : entityCode;

  return {
    json: {
      to: item.json.recipient.email,
      subject: `Bản tin cuối tuần – ${label} – ${date}`,
      message: [
        section("Ngành nổi bật", textItems(digest.top_sectors)),
        modelSection("Dự báo tuần tới", digest.forecast, digest.forecast_baseline),
        modelSection("Khuyến nghị nổi bật", digest.recommendations, digest.recommendations_baseline),
        section("Tin nổi bật", headlines(digest.highlights)),
      ].join("\n\n"),
    },
    pairedItem: { item: index },
  };
});
