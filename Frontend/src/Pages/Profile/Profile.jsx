import React, { useEffect, useState } from 'react';
import api from '../../Services/api';
import { useNavigate } from 'react-router-dom';

const Profile = () => {

    const nav=useNavigate()

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editMode, setEditMode] = useState(false);

  const [showPasswordForm, setShowPasswordForm] = useState(false);

  const [passwordData, setPasswordData] = useState({
                                                    currentPassword: "",
                                                    newPassword: ""
                                                    });

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setError("");

      const res = await api.get('/api/auth/me');

      setUser(res.data.data);

    } catch (error) {
      console.log(error);
      setError(
        error.response?.data?.message ||
        "Unable to load profile"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  if (loading) {
    return (
      <div className="text-center mt-10">
        <p className="text-lg text-gray-500">
          Loading profile...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center mt-10">
        <p className="text-lg text-red-600">
          {error}
        </p>
      </div>
    );
  }

  const handleChange = (e) => {
  const { name, value } = e.target;
        setUser({...user,[name]: value});
    };

    const handleUpdate = async (e) => {
    e.preventDefault();

        try {
            setError("");

            const res = await api.put('/api/auth/me', {
            name: user.name,
            email: user.email
            });

            setUser(res.data.data);
            setEditMode(false);

            alert("Profile updated successfully");

        } catch (error) {
            console.log(error);

            setError(
            error.response?.data?.message ||
            "Unable to update profile"
            );
        }
};

const handlePasswordChange = (e) => {
  const { name, value } = e.target;

  setPasswordData({...passwordData,[name]: value });
};

const handleChangePassword = async (e) => {
  e.preventDefault();

  try {
    setError("");

    const res = await api.put('/api/auth/change-password',  passwordData );

    alert(res.data.message);

    setPasswordData({
      currentPassword: "",
      newPassword: ""
    });

    setShowPasswordForm(false);

  } catch (error) {
    console.log(error);

    setError(
      error.response?.data?.message ||
      "Unable to change password"
    );
  }
};

  return (
<div className="max-w-2xl mx-auto mt-10 bg-white rounded-lg shadow p-8">

  <div className="flex justify-between items-center mb-6">
    <h2 className="text-3xl font-bold text-green-700">
      👤 My Profile
    </h2>

    {!editMode && (
      <button
        onClick={() => setEditMode(!editMode)}
        className="bg-green-700 text-white px-5 py-2 rounded-lg hover:bg-green-800"
      >
        ✏️ Edit
      </button>
    )}
  </div>

  {error && (
    <p className="text-red-600 mb-4">
      {error}
    </p>
  )}

  {editMode ? (

    <form onSubmit={handleUpdate} className="space-y-5">

      <div>
        <label className="block text-gray-600 mb-1">
          Name
        </label>

        <input
          type="text"
          name="name"
          value={user.name}
          onChange={handleChange}
          className="w-full border rounded-lg px-4 py-2"
        />
      </div>

      <div>
        <label className="block text-gray-600 mb-1">
          Email
        </label>

        <input
          type="email"
          name="email"
          value={user.email}
          onChange={handleChange}
          className="w-full border rounded-lg px-4 py-2"
        />
      </div>

      <div className="flex gap-3">

        <button
          type="submit"
          className="flex-1 bg-green-700 text-white py-2 rounded-lg hover:bg-green-800"
        >
          💾 Save Changes
        </button>

        <button
          type="button"
          onClick={() => setEditMode(false)}
          className="flex-1 bg-gray-500 text-white py-2 rounded-lg hover:bg-gray-600"
        >
          Cancel
        </button>

      </div>

    </form>

  ) : (

    <div className="space-y-4">

      <div>
        <p className="text-gray-500">Name</p>
        <p className="text-lg font-semibold">
          {user.name}
        </p>
      </div>

      <div>
        <p className="text-gray-500">Email</p>
        <p className="text-lg font-semibold">
          {user.email}
        </p>
      </div>

      <div>
        <p className="text-gray-500">Role</p>
        <p className="text-lg font-semibold capitalize">
          {user.role}
        </p>
      </div>

      <div>
        <p className="text-gray-500">Account Created</p>
        <p className="text-lg font-semibold">
          {new Date(user.createdAt).toLocaleDateString()}
        </p>
      </div>

    </div>

  )}

  <div className="mt-8 border-t pt-6">

  {!showPasswordForm && (
    <div className='flex  justify-between'>
        <button
      onClick={() => setShowPasswordForm(true)}
      className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700">
      🔐 Change Password
    </button>

    <button onClick={()=>{nav('/')}} className='border p-2 rounded-lg bg-green-700 hover:bg-green-800 transition text-white w-60'>← Back</button>
    </div>
  )}

</div>

{showPasswordForm && (
  <form
    onSubmit={handleChangePassword}
    className="mt-5 space-y-4"
  >

    <div>
      <label className="block text-gray-600 mb-1">
        Current Password
      </label>

      <input
        type="password"
        name="currentPassword"
        value={passwordData.currentPassword}
        onChange={handlePasswordChange}
        required
        className="w-full border rounded-lg px-4 py-2"
      />
    </div>

    <div>
      <label className="block text-gray-600 mb-1">
        New Password
      </label>

      <input
        type="password"
        name="newPassword"
        value={passwordData.newPassword}
        onChange={handlePasswordChange}
        required
        minLength={6}
        className="w-full border rounded-lg px-4 py-2"
      />
    </div>

    <div className="flex gap-3">

      <button
        type="submit"
        className="flex-1 bg-green-700 text-white py-2 rounded-lg hover:bg-green-800"
      >
        Change Password
      </button>

      <button
        type="button"
        onClick={() => setShowPasswordForm(false)}
        className="flex-1 bg-gray-500 text-white py-2 rounded-lg hover:bg-gray-600"
      >
        Cancel
      </button>

    </div>

  </form>
)}

</div>

  );
};

export default Profile;