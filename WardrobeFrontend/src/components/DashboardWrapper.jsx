import DashboardComponent from './Dashboard'
import { readFavorites } from '../utils/readFavorites'
import { hexToRgba } from '../utils/hexToRgba'
import { SLIDER_COLORS } from '../utils/sliderColors'
import { uploadedClosetStore } from '../utils/uploadedClosetStore'
import Closet from './Closet'

function DashboardWrapper({ email, logout }) {
  return (
    <DashboardComponent
      email={email}
      logout={logout}
      readFavorites={readFavorites}
      hexToRgba={hexToRgba}
      sliderColors={SLIDER_COLORS}
      uploadedClosetStore={uploadedClosetStore}
      Closet={Closet}
    />
  )
}

export default DashboardWrapper