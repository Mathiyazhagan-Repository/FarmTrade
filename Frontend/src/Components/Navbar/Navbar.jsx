import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom';

const Navbar = ({ favorites }) => {
  const nav = useNavigate();

  const token = localStorage.getItem("token");
  const name = localStorage.getItem("name");

  const handleLogout = () => {

    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("name");
    localStorage.removeItem("favorites");
    alert("Logged out successfully");
    nav("/login");
  };

  const [menuOpen, setMenuOpen] = useState(false)
  return (
    <nav className="bg-green-700 text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 py-4">

        <div className="flex items-center justify-between">

          <div
            onClick={() => nav("/")}
            className="text-2xl font-bold cursor-pointer"
          >
            🌾 FarmTrade
          </div>

          <div className="hidden md:flex items-center gap-6">

            <button onClick={() => nav("/")}>
              Home
            </button>

            <button onClick={() => nav("/browse")}>
              Browse Livestock
            </button>

            {token && (
              <button onClick={() => nav("/dashboard")}>
                Dashboard
              </button>
            )}

            <button onClick={() => nav("/favorites")}>
              ❤️ Favorites ({favorites?.length || 0})
            </button>

            {token ? (
              <>
                <span>
                  Welcome, {name || "User"}
                </span>

                <button
                  onClick={handleLogout}
                  className="bg-white text-green-700 px-4 py-2 rounded-lg hover:bg-gray-100"
                >
                  Logout
                </button>

                <button onClick={() => nav('/profile')} className="bg-white text-green-700 px-4 py-2 rounded-lg">
                  👤 Profile
                </button>
              </>
            ) : (
              <>
                <button onClick={() => nav("/login")}>
                  Login
                </button>

                <button
                  onClick={() => nav("/ragister")}
                  className="bg-white text-green-700 px-4 py-2 rounded-lg hover:bg-gray-100"
                >
                  Register
                </button>
              </>
            )}

          </div>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden text-2xl"
          >
            {menuOpen ? "✕" : "☰"}
          </button>

        </div>

        {menuOpen && (
          <div className="md:hidden flex flex-col gap-4 mt-4 border-t border-green-600 pt-4">

            <button
              onClick={() => {
                nav("/");
                setMenuOpen(false);
              }}
              className="text-left"
            >
              Home
            </button>

            <button
              onClick={() => {
                nav("/browse");
                setMenuOpen(false);
              }}
              className="text-left"
            >
              Browse Livestock
            </button>

            {token && (
              <button
                onClick={() => {
                  nav("/dashboard");
                  setMenuOpen(false);
                }}
                className="text-left"
              >
                Dashboard
              </button>
            )}

            <button
              onClick={() => {
                nav("/favorites");
                setMenuOpen(false);
              }}
              className="text-left"
            >
              ❤️ Favorites ({favorites?.length || 0})
            </button>

            {token ? (
              <>
                <span>
                  Welcome, {name || "User"}
                </span>
                <button
                  onClick={handleLogout}
                  className="bg-white text-green-700 px-4 py-2 rounded-lg"
                >
                  Logout
                </button>
                <button onClick={() => nav('/profile')} className="bg-white text-green-700 px-4 py-2 rounded-lg">
                  👤 Profile
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    nav("/login");
                    setMenuOpen(false);
                  }}
                  className="text-left"
                >
                  Login
                </button>

                <button
                  onClick={() => {
                    nav("/ragister");
                    setMenuOpen(false);
                  }}
                  className="bg-white text-green-700 px-4 py-2 rounded-lg"
                >
                  Register
                </button>
              </>
            )}

          </div>
        )}

      </div>
    </nav>
  );
}

export default Navbar;