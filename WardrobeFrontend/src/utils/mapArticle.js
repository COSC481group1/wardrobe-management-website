
 // Convert backend database articles into the format used by closet cards
export function mapArticle(article) {
  const categoryMap = {
    Undertop: 'Top',
    Overtop: 'Overtop',
    Bottom: 'Bottom',
    Shoe: 'Shoes',
    Headwear: 'Headwear',
    Misc: 'Accessories'
  }

  return {
    id: `article-${article.articleId}`,
    articleId: article.articleId,
    category: categoryMap[article.category] || 'Accessories',
    name: article.name,
    description: article.description,
    palette: article.palette,
    tags: article.tags,
    imageId: article.imageId,
    filename: article.filename
  }
}
