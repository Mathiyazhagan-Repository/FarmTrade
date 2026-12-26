import React from 'react'
import { Routes, Route } from 'react-router-dom'

import AnimalDetails from '../Pages/AnimalDetails/AnimalDetails'
import Browse from '../Pages/Browse/Browse'
import Dashboard from '../Pages/Dashboard/Dashboard'
import Home from '../Pages/Home/Home'
import ListAnimal from '../Pages/ListAnimal/ListAnimal'
import Login from '../Pages/Login/Login'
import NotFound from '../Pages/NotFound/NotFound'
import Register from '../Pages/Register/Register'
import MainLayout from '../Layouts/MainLayout'
import Favorites from '../Pages/Favorites/Favorites'
import EditAnimal from '../Pages/EditAnimal/EditAnimal'
import ProtectedRoute from '../Components/ProtectedRoute/ProtectedRoute'
import Profile from '../Pages/Profile/Profile'
import SellerOnboarding from '../Pages/SellerOnboarding/SellerOnboarding'
import SellerApplications from '../Pages/SellerApplications/SellerApplications'
import CategoryPage from '../Pages/Category/CategoryPage'
import SellerDirectory from '../Pages/Sellers/SellerDirectory'
import SellerProfile from '../Pages/Sellers/SellerProfile'
import SellerProfilePage from '../Pages/SellerProfile/SellerProfile'
import About from '../Pages/About/About'
import Contact from '../Pages/Contact/Contact'
import FAQ from '../Pages/FAQ/FAQ'
import AdminInbox from '../Pages/AdminInbox/AdminInbox'
import CategoryManagement from '../Pages/CategoryManagement/CategoryManagement'
import SellerManagement from '../Pages/SellerManagement/SellerManagement'
import TestimonialManagement from '../Pages/TestimonialManagement/TestimonialManagement'
import SellerListings from '../Pages/SellerListings/SellerListings'
import SellerListingForm from '../Pages/SellerListings/SellerListingForm'
import SellerListingPreview from '../Pages/SellerListings/SellerListingPreview'
import SellerOrders from '../Pages/SellerOrders/SellerOrders'
import SellerOrderDetails from '../Pages/SellerOrders/SellerOrderDetails'
import SellerReviews from '../Pages/SellerReviews/SellerReviews'
import ListingReviews from '../Pages/ListingReviews/ListingReviews'
import ForgotPassword from '../Pages/ForgotPassword/ForgotPassword'
import ResetPassword from '../Pages/ResetPassword/ResetPassword'
import ChangePassword from '../Pages/ChangePassword/ChangePassword'
import AccountLayout from '../Pages/Account/AccountLayout'
import ProfileSettings from '../Pages/Account/ProfileSettings'
import AddressesPage from '../Pages/Account/AddressesPage'
import SecuritySettings from '../Pages/Account/SecuritySettings'
import Enquiries from '../Pages/Enquiries/Enquiries'
import EnquiryDetails from '../Pages/Enquiries/EnquiryDetails'
import Messages from '../Pages/Messages/Messages'
import Notifications from '../Pages/Notifications/Notifications'
import MyReviews from '../Pages/MyReviews/MyReviews'
import ContactSupport from '../Pages/Support/ContactSupport'
import MySupportRequests from '../Pages/Support/MySupportRequests'
import SupportRequestDetails from '../Pages/Support/SupportRequestDetails'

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