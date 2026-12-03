
import ClosetItem from './ClosetItem'

// Show the clothing items that the user saved as favorites
function FavoritesPage({ favorites = [], toggleFavorite }) {
  return (
    <section className="favorites-page">
      <h1>Your favourites</h1>

      {favorites.length ? (
        <div className="closet-item-grid">
          {favorites.map(item => (
            <ClosetItem
              key={item.id}
              item={item}
              isFavorite={true}
              onFavorite={() => toggleFavorite(item)}
            />
          ))}
        </div>
      ) : (
        <div className="closet-empty">
          <h2>No favourites yet</h2>
          <p>Items you save from your closet will appear here.</p>
        </div>
      )}
    </section>
  )
}

export default FavoritesPage
