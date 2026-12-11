import { Users, Target, Shield } from 'lucide-react';
import SEO from '../components/SEO';

export default function About() {
    return (
        <div className="min-h-screen bg-gray-50">
            <SEO title="About Us" description="Learn more about JustRentIt and our mission to simplify rental management." />

            {/* Hero Section */}
            <div className="bg-blue-900 text-white py-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <h1 className="text-4xl md:text-5xl font-bold mb-6">About JustRentIt</h1>
                    <p className="text-xl text-blue-100 max-w-3xl mx-auto">
                        We are revolutionizing the way people rent and manage properties.
                        Simple, transparent, and efficient for everyone.
                    </p>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">

                {/* Mission Section */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-20">
                    <div className="bg-white p-8 rounded-2xl shadow-sm text-center">
                        <div className="w-16 h-16 bg-blue-100 text-blue-900 rounded-full flex items-center justify-center mx-auto mb-6">
                            <Target className="w-8 h-8" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 mb-4">Our Mission</h3>
                        <p className="text-gray-600">
                            To bridge the gap between landlords and renters with a seamless, technology-driven platform that builds trust and convenience.
                        </p>
                    </div>
                    <div className="bg-white p-8 rounded-2xl shadow-sm text-center">
                        <div className="w-16 h-16 bg-blue-100 text-blue-900 rounded-full flex items-center justify-center mx-auto mb-6">
                            <Users className="w-8 h-8" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 mb-4">Community First</h3>
                        <p className="text-gray-600">
                            We believe in creating a community where finding a home or listing a property is as easy as a few clicks, supported by real people.
                        </p>
                    </div>
                    <div className="bg-white p-8 rounded-2xl shadow-sm text-center">
                        <div className="w-16 h-16 bg-blue-100 text-blue-900 rounded-full flex items-center justify-center mx-auto mb-6">
                            <Shield className="w-8 h-8" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 mb-4">Trust & Safety</h3>
                        <p className="text-gray-600">
                            Your security is our priority. We verify listings and users to ensure a safe environment for all transactions.
                        </p>
                    </div>
                </div>

            </div>
        </div>
    );
}
