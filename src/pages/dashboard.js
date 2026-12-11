import React, { useState, useEffect, useMemo } from "react";
import { Loader2, Calendar as CalendarIcon, Building2 } from "lucide-react";
import MyProperties from "../components/dashboard/MyProperties";
import MyBookings from "../components/dashboard/MyBookings";
import LandlordBookings from "../components/dashboard/LandlordBookings";
import { useSession, signIn } from "next-auth/react";
import { useRouter } from "next/router";
import SEO from "../components/SEO";

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('bookings');

  // Allow deep-linking / voice navigation to a specific tab via ?tab=
  useEffect(() => {
    if (router.query.tab && typeof router.query.tab === 'string') {
      setActiveTab(router.query.tab);
    }
  }, [router.query.tab]);

  // Allow Leo (or any other in-page control) to switch tabs live without reload
  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.tab) setActiveTab(e.detail.tab);
    };
    window.addEventListener('leo:set-dashboard-tab', handler);
    return () => window.removeEventListener('leo:set-dashboard-tab', handler);
  }, []);

  const user = useMemo(() => {
    const u = session && {
      email: session.user.email,
      user_type: session.user.user_type || "renter",
    };
    console.log("[Dashboard] User:", u);
    return u;
  }, [session]);

  const userType = user?.user_type;

  useEffect(() => {
    if (userType === "landlord" || userType === "both") {
      setActiveTab("received_bookings");
    } else if (user) {
      setActiveTab("bookings");
    }
  }, [user, userType]);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-900" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center flex-col">
        <p className="mb-4 text-lg">You must be signed in to access the dashboard.</p>
        <button
          className="px-6 py-2 bg-blue-900 text-white rounded"
          type="button"
          onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-cream py-8">
      <SEO title="Dashboard" description="Manage your properties and bookings on JustRentIt." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-brand-dark mb-2">My Dashboard</h1>
          <p className="text-brand-dark/70">Manage your properties and bookings</p>
        </div>

        {/* Tabs Switcher */}
        <div className="mb-8 flex gap-4 overflow-x-auto pb-2">
          {(user.user_type === "landlord" || user.user_type === "both") && (
            <>
              <button
                className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all whitespace-nowrap ${activeTab === "received_bookings"
                  ? "bg-brand-blue text-white shadow-lg shadow-brand-blue/20"
                  : "bg-white text-brand-dark/70 hover:bg-brand-blue/5 hover:text-brand-blue border border-brand-blue/10"
                  }`}
                onClick={() => setActiveTab("received_bookings")}
              >
                <CalendarIcon className="w-4 h-4" />
                Received Bookings
              </button>
              <button
                className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all whitespace-nowrap ${activeTab === "properties"
                  ? "bg-brand-blue text-white shadow-lg shadow-brand-blue/20"
                  : "bg-white text-brand-dark/70 hover:bg-brand-blue/5 hover:text-brand-blue border border-brand-blue/10"
                  }`}
                onClick={() => setActiveTab("properties")}
              >
                <Building2 className="w-4 h-4" />
                My Properties
              </button>
            </>
          )}

          {(user.user_type === "renter" || user.user_type === "both") && (
            <button
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all whitespace-nowrap ${activeTab === "bookings"
                ? "bg-brand-blue text-white shadow-lg shadow-brand-blue/20"
                : "bg-white text-brand-dark/70 hover:bg-brand-blue/5 hover:text-brand-blue border border-brand-blue/10"
                }`}
              onClick={() => setActiveTab("bookings")}
            >
              <CalendarIcon className="w-4 h-4" />
              My Bookings
            </button>
          )}
        </div>

        {/* Tab Contents */}
        <div className="bg-white rounded-2xl shadow-lg p-6 border border-brand-blue/10 min-h-[500px]">
          {(user.user_type === "landlord" || user.user_type === "both") && activeTab === "received_bookings" && (
            <LandlordBookings />
          )}
          {(user.user_type === "landlord" || user.user_type === "both") && activeTab === "properties" && (
            <MyProperties user={user} />
          )}
          {(user.user_type === "renter" || user.user_type === "both") && activeTab === "bookings" && (
            <MyBookings user={user} />
          )}
        </div>
      </div>
    </div>
  );
}
