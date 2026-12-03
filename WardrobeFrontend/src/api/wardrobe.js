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

export async function updateArticle(articleId, fields) {
  return callApi('PUT', `/Wardrobe/article/${articleId}`, { body: fields });
}

export async function deleteArticle(articleId) {
  return callApi('DELETE', `/Wardrobe/article/${articleId}`);
}

export async function getOutfits() {
  return callApi('GET', '/Wardrobe/outfits');
}


export async function createOutfit(outfit) {
  return callApi('POST', '/Wardrobe/outfit', {
    body: outfit
  });
}

export async function deleteOutfit(outfitId) {
  return callApi('DELETE', `/Wardrobe/outfit/${outfitId}`);
}

export async function getRecommendation(weather) {
  return callApi('POST', '/Wardrobe/recommendation', {
    body: {
      temperatureF: weather.temperature,
      feelsLikeF: weather.feelsLike,
      windSpeed: weather.windSpeed,
      code: weather.code,
      rainChance: weather.rain ?? null
    }
  })
}

