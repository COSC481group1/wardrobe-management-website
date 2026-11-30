import { callApi } from './auth';

export async function getArticles() {
  return callApi('GET', '/Wardrobe/articles');
}


export async function uploadArticle(file, article = {}) {
  const formData = new FormData();

  formData.append('File', file);

  Object.entries(article).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      formData.append(`Article.${key}`, value);
    }
  });

  return callApi('POST', '/ClothingImages', {
    body: formData
  });
}
