import { lazy } from 'react'
import { Routes, Route } from 'react-router-dom'

import MainLayout from '../Layouts/MainLayout'
import ProtectedRoute from '../Components/ProtectedRoute/ProtectedRoute'

const AnimalDetails = lazy(() => import('../Pages/AnimalDetails/AnimalDetails'))
const Browse = lazy(() => import('../Pages/Browse/Browse'))
const Dashboard = lazy(() => import('../Pages/Dashboard/Dashboard'))
const Home = lazy(() => import('../Pages/Home/Home'))
const ListAnimal = lazy(() => import('../Pages/ListAnimal/ListAnimal'))
const Login = lazy(() => import('../Pages/Login/Login'))
const NotFound = lazy(() => import('../Pages/NotFound/NotFound'))
const Register = lazy(() => import('../Pages/Register/Register'))
const Favorites = lazy(() => import('../Pages/Favorites/Favorites'))
const EditAnimal = lazy(() => import('../Pages/EditAnimal/EditAnimal'))
const Profile = lazy(() => import('../Pages/Profile/Profile'))
const SellerOnboarding = lazy(() => import('../Pages/SellerOnboarding/SellerOnboarding'))
const SellerApplications = lazy(() => import('../Pages/SellerApplications/SellerApplications'))
const CategoryPage = lazy(() => import('../Pages/Category/CategoryPage'))
const SellerDirectory = lazy(() => import('../Pages/Sellers/SellerDirectory'))
const SellerProfile = lazy(() => import('../Pages/Sellers/SellerProfile'))
const SellerProfilePage = lazy(() => import('../Pages/SellerProfile/SellerProfile'))
const About = lazy(() => import('../Pages/About/About'))
const Contact = lazy(() => import('../Pages/Contact/Contact'))
const FAQ = lazy(() => import('../Pages/FAQ/FAQ'))
const AdminInbox = lazy(() => import('../Pages/AdminInbox/AdminInbox'))
const CategoryManagement = lazy(() => import('../Pages/CategoryManagement/CategoryManagement'))
const SellerManagement = lazy(() => import('../Pages/SellerManagement/SellerManagement'))
const TestimonialManagement = lazy(() => import('../Pages/TestimonialManagement/TestimonialManagement'))
const SellerListings = lazy(() => import('../Pages/SellerListings/SellerListings'))
const SellerListingForm = lazy(() => import('../Pages/SellerListings/SellerListingForm'))
const SellerListingPreview = lazy(() => import('../Pages/SellerListings/SellerListingPreview'))
const SellerOrders = lazy(() => import('../Pages/SellerOrders/SellerOrders'))
const SellerOrderDetails = lazy(() => import('../Pages/SellerOrders/SellerOrderDetails'))
const SellerEarnings = lazy(() => import('../Pages/SellerEarnings/SellerEarnings'))
const SellerReviews = lazy(() => import('../Pages/SellerReviews/SellerReviews'))
const ListingReviews = lazy(() => import('../Pages/ListingReviews/ListingReviews'))
const ForgotPassword = lazy(() => import('../Pages/ForgotPassword/ForgotPassword'))
const ResetPassword = lazy(() => import('../Pages/ResetPassword/ResetPassword'))
const ChangePassword = lazy(() => import('../Pages/ChangePassword/ChangePassword'))
const AccountLayout = lazy(() => import('../Pages/Account/AccountLayout'))
const ProfileSettings = lazy(() => import('../Pages/Account/ProfileSettings'))
const AddressesPage = lazy(() => import('../Pages/Account/AddressesPage'))
const SecuritySettings = lazy(() => import('../Pages/Account/SecuritySettings'))
const Enquiries = lazy(() => import('../Pages/Enquiries/Enquiries'))
const EnquiryDetails = lazy(() => import('../Pages/Enquiries/EnquiryDetails'))
const DemoPaymentCheckout = lazy(() => import('../Pages/Checkout/DemoPaymentCheckout'))
const Messages = lazy(() => import('../Pages/Messages/Messages'))
const Notifications = lazy(() => import('../Pages/Notifications/Notifications'))
const MyReviews = lazy(() => import('../Pages/MyReviews/MyReviews'))
const ContactSupport = lazy(() => import('../Pages/Support/ContactSupport'))
const MySupportRequests = lazy(() => import('../Pages/Support/MySupportRequests'))
const SupportRequestDetails = lazy(() => import('../Pages/Support/SupportRequestDetails'))

const AppRoutes = ({
  favorites,
  favoritesCount,
  favoriteEntries,
  favoritesLoading,
  favoritesError,
  refreshFavorites,
  onToggleFavorite
}) => {
  return (
    <Routes>
      <Route element={<MainLayout favorites={favorites} favoritesCount={favoritesCount} />}>
        <Route path="/" element={<Home favorites={favorites} onToggleFavorite={onToggleFavorite} />} />
        <Route path="/browse" element={<Browse favorites={favorites} onToggleFavorite={onToggleFavorite} />} />
        <Route path="/details/:id" element={<AnimalDetails favorites={favorites} onToggleFavorite={onToggleFavorite} />} />
        <Route path="/categories/:slug" element={<CategoryPage favorites={favorites} onToggleFavorite={onToggleFavorite} />} />
        <Route path="/sellers" element={<SellerDirectory />} />
        <Route path="/sellers/:id" element={<SellerProfile favorites={favorites} onToggleFavorite={onToggleFavorite} />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/help" element={<FAQ />} />
        <Route path="/faq" element={<FAQ />} />
        <Route path="/support" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <ContactSupport />
          </ProtectedRoute>
        } />
        <Route path="/support/requests" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <MySupportRequests />
          </ProtectedRoute>
        } />
        <Route path="/support/requests/:id" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <SupportRequestDetails />
          </ProtectedRoute>
        } />
        <Route path="/list-animal"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <ListAnimal />
            </ProtectedRoute>
          } />
        <Route path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard favorites={favorites} favoritesCount={favoritesCount} />
            </ProtectedRoute>
          } />
        <Route path="/favorites" element={
          <ProtectedRoute>
            <Favorites
              favoriteEntries={favoriteEntries}
              favorites={favorites}
              loading={favoritesLoading}
              error={favoritesError}
              onRetry={refreshFavorites}
              onToggleFavorite={onToggleFavorite}
            />
          </ProtectedRoute>
        } />
        <Route path="/notifications" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <Notifications />
          </ProtectedRoute>
        } />
        <Route path="/my-reviews" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <MyReviews />
          </ProtectedRoute>
        } />
        <Route path="/enquiries" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <Enquiries mode="buyer" />
          </ProtectedRoute>
        } />
        <Route path="/enquiries/:id" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <EnquiryDetails mode="buyer" />
          </ProtectedRoute>
        } />
        <Route path="/purchase-requests" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <Enquiries mode="buyer" purchaseRequests />
          </ProtectedRoute>
        } />
        <Route path="/purchase-requests/:id" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <EnquiryDetails mode="buyer" purchaseRequests />
          </ProtectedRoute>
        } />
        <Route path="/purchase-requests/:id/checkout" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <DemoPaymentCheckout />
          </ProtectedRoute>
        } />
        <Route path="/seller/enquiries" element={
          <ProtectedRoute allowedRoles={['seller']}>
            <Enquiries mode="seller" />
          </ProtectedRoute>
        } />
        <Route path="/seller/enquiries/:id" element={
          <ProtectedRoute allowedRoles={['seller']}>
            <EnquiryDetails mode="seller" />
          </ProtectedRoute>
        } />
        <Route path="/seller/purchase-requests" element={
          <ProtectedRoute allowedRoles={['seller']}>
            <Enquiries mode="seller" purchaseRequests />
          </ProtectedRoute>
        } />
        <Route path="/seller/purchase-requests/:id" element={
          <ProtectedRoute allowedRoles={['seller']}>
            <EnquiryDetails mode="seller" purchaseRequests />
          </ProtectedRoute>
        } />
        <Route path="/messages" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <Messages mode="buyer" />
          </ProtectedRoute>
        } />
        <Route path="/messages/:id" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <Messages mode="buyer" />
          </ProtectedRoute>
        } />
        <Route path="/seller/messages" element={
          <ProtectedRoute allowedRoles={['seller']}>
            <Messages mode="seller" />
          </ProtectedRoute>
        } />
        <Route path="/seller/messages/:id" element={
          <ProtectedRoute allowedRoles={['seller']}>
            <Messages mode="seller" />
          </ProtectedRoute>
        } />
        <Route path="/editAnimal/:id"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <EditAnimal />
            </ProtectedRoute>
          } />
        <Route path="/seller/listings"
          element={
            <ProtectedRoute allowedRoles={['seller']}>
              <SellerListings />
            </ProtectedRoute>
          } />
        <Route path="/seller/listings/new"
          element={
            <ProtectedRoute allowedRoles={['seller']}>
              <SellerListingForm />
            </ProtectedRoute>
          } />
        <Route path="/seller/listings/:id/edit"
          element={
            <ProtectedRoute allowedRoles={['seller']}>
              <SellerListingForm />
            </ProtectedRoute>
          } />
        <Route path="/seller/listings/:id"
          element={
            <ProtectedRoute allowedRoles={['seller']}>
              <SellerListingPreview />
            </ProtectedRoute>
          } />
        <Route path="/seller/orders" element={
          <ProtectedRoute allowedRoles={['seller']}>
            <SellerOrders />
          </ProtectedRoute>
        } />
        <Route path="/seller/orders/:id" element={
          <ProtectedRoute allowedRoles={['seller']}>
            <SellerOrderDetails />
          </ProtectedRoute>
        } />
        <Route path="/seller/earnings" element={
          <ProtectedRoute allowedRoles={['seller']}>
            <SellerEarnings />
          </ProtectedRoute>
        } />
        <Route path="/seller/reviews" element={
          <ProtectedRoute allowedRoles={['seller']}>
            <SellerReviews />
          </ProtectedRoute>
        } />
        <Route path="/seller/profile"
          element={
            <ProtectedRoute allowedRoles={['seller']}>
              <SellerProfilePage />
            </ProtectedRoute>
          } />
        <Route path="/profile" element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        } />
        <Route path="/account" element={
          <ProtectedRoute allowedRoles={['user']}>
            <AccountLayout />
          </ProtectedRoute>
        }>
          <Route index element={<ProfileSettings />} />
          <Route path="addresses" element={<AddressesPage />} />
          <Route path="security" element={<SecuritySettings />} />
        </Route>
        <Route path="/change-password" element={
          <ProtectedRoute allowedRoles={['user']}>
            <ChangePassword />
          </ProtectedRoute>
        } />
        <Route path="/seller-onboarding" element={
          <ProtectedRoute allowedRoles={['user', 'seller']}>
            <SellerOnboarding />
          </ProtectedRoute>
        } />
        <Route path="/seller-applications" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <SellerApplications />
          </ProtectedRoute>
        } />
        <Route path="/admin/inbox" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminInbox />
          </ProtectedRoute>
        } />
        <Route path="/admin/categories" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <CategoryManagement />
          </ProtectedRoute>
        } />
        <Route path="/admin/sellers" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <SellerManagement />
          </ProtectedRoute>
        } />
        <Route path="/admin/listing-reviews" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <ListingReviews />
          </ProtectedRoute>
        } />
        <Route path="/admin/testimonials" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <TestimonialManagement />
          </ProtectedRoute>
        } />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default AppRoutes