// Step 1, 2, 3 progress indicators
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Alert, ActivityIndicator, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ActiveDelivery, DeliveryStep } from '../../types/delivery';
import { fetchActiveDeliveryApi, updateOrderStatusApi, updateRiderLocationApi } from '../../services/api';
import { DeliveryProgressBar } from '../../components/delivery/DeliveryProgressBar';
import { ArtistPickupCard } from '../../components/delivery/ArtistPickupCard';
import { BuyerDeliveryCard } from '../../components/delivery/BuyerDeliveryCard';


export default function DeliveryDetailScreen() {
    const router = useRouter();
    const { id } = useLocalSearchParams(); // Order ID passed in route

    // Delivery
    const [delivery, setDelivery] = useState<ActiveDelivery | null>(null);
    const [loading, setLoading] = useState(true);
    const [updatingStatus, setUpdatingStatus] = useState(false);

    // Photo
    const [artistPhotoUri, setArtistPhotoUri] = useState<string | null>(null);
    const [buyerPhotoUri, setBuyerPhotoUri] = useState<string | null>(null);

    // Fetch specific order details
    const loadDeliveryDetails = useCallback(async () => {
        try {
            const data = await fetchActiveDeliveryApi();
            setDelivery(data);
        } catch (error) {
            console.error('Failed to load delivery details:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDeliveryDetails();
    }, [loadDeliveryDetails]);

    // Open Camera
    const handleTakeProofPhoto = async (type: 'artist' | 'buyer') => {
        // Request permission
        const { status } = await ImagePicker.requestCameraPermissionsAsync();

        if (status !== 'granted') {
            Alert.alert(
                'Permission Required',
                'Camera acccess is needed to capture proof of delivery.'
            );
            return;
        }

        // Launch camera
        const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'], // || ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [4, 3],
            quality: 0.7,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
            const capturedUri = result.assets[0].uri;
            if (type === 'artist') {
                setArtistPhotoUri(capturedUri);
            } else {
                setBuyerPhotoUri(capturedUri);
            }
            Alert.alert('Success', 'Proof photo captured successfully!');
        }
    };

    // Active Delivery State Progress
    const handleNextDeliverySteps = async () => {
        if (!delivery) return;

        let nextStep: DeliveryStep = delivery.step;

        if (delivery.step === 'ACCEPTED') nextStep = 'ARRIVED_AT_ARTIST';
        else if (delivery.step === 'ARRIVED_AT_ARTIST') nextStep = 'PICKED_UP';
        else if (delivery.step === 'PICKED_UP') nextStep = 'IN_TRANSIT';
        else if (delivery.step === 'IN_TRANSIT') nextStep = 'ARRIVED_AT_BUYER';
        else if (delivery.step === 'ARRIVED_AT_BUYER') nextStep = 'DELIVERED';

        setUpdatingStatus(true);
        const result = await updateOrderStatusApi(delivery.id, nextStep as any);
        setUpdatingStatus(false);

        if (result) {
            if (nextStep === 'DELIVERED') {
                // Clear active order
                Alert.alert('Delivery Completed!', 'Order has been delivered and recorded in History.', [
                    { text: 'OK', onPress: () => router.replace('/(tabs)')}
                ]);
            } else {
                // Update active order
                setDelivery({ ...delivery, step: nextStep });
            }
        } else {
            Alert.alert('Update failed.', 'Could not update delivery status. Please try again.');
        }
    };

    const openNavigation = (lat?: number, lng?: number) => {
        if (!lat || !lng) {
            Alert.alert('Location Unavailable.', 'Coordinates not available for navigation.');
            return;
        }
        Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`);
    };

    if (loading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#BC5454"/>
                <Text style={styles.loadingText}>Loading Delivery Details...</Text>
            </View>
        );
    }

    if (!delivery) {
        return (
            <View style={styles.centerContainer}>
                <Text style={styles.errorText}>Delivery information not found.</Text>
                <TouchableOpacity style={styles.backButtonSimple} onPress={() => router.back()}>
                    <Text style={styles.backButtonSimpleText}>Back to Dashboard</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#BC5454"/>

            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backRow}
                    onPress={() => router.replace('/(tabs)')}
                    activeOpacity={0.8}
                >
                    <Ionicons name="arrow-back" size={20} color="#FFFFFF"/>
                    <Text style={styles.backText}>Back to Dashboard</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Delivery Details</Text>
                <Text style={styles.headerSubtitle}>Order #{delivery.id || id}</Text>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {/* Payment Badge */}
                <View style={styles.paymentBadge}>
                    <Ionicons name="car-outline" size={16} color="#2980B9"/>
                    <Text style={styles.paymentBadgeText}>Payment Method: {delivery.paymentMethod}</Text>
                </View>

                {/* Stepper Progress Bar Component */}
                <DeliveryProgressBar currentStep={delivery.step}/>
                
                {/* Step 1 and 2: Artist Pickup */}
                {(delivery.step === 'ACCEPTED' || delivery.step === 'ARRIVED_AT_ARTIST') && (
                    <ArtistPickupCard
                        artist={delivery.artist}
                        isArrived={delivery.step === 'ARRIVED_AT_ARTIST'}
                        onTakePhoto={() => handleTakeProofPhoto('artist')}
                    />
                )}

                {/* Step 3, 4, and 5: Deliver to Buyer */}
                {(delivery.step === 'PICKED_UP' || delivery.step === 'IN_TRANSIT' || delivery.step === 'ARRIVED_AT_BUYER') && (
                    <BuyerDeliveryCard
                        buyer={delivery.buyer}
                        isArrived={delivery.step === 'ARRIVED_AT_BUYER'}
                        onTakePhoto={() => handleTakeProofPhoto('buyer')}
                    />
                )}

                {/* Step action button */}
                <TouchableOpacity
                    style={[
                        styles.actionButton,
                        delivery.step === 'ARRIVED_AT_BUYER' ? styles.btnGreen : styles.btnRed
                    ]}
                    onPress={handleNextDeliverySteps}
                    disabled={updatingStatus}
                    activeOpacity={0.8}
                >
                    {updatingStatus ? (
                        <ActivityIndicator size="small" color="#FFFFFF"/>
                    ) : (
                        <Text style={styles.actionButtonText}>
                            {delivery.step === 'ACCEPTED' && 'Arrived at Artist Location'}
                            {delivery.step === 'ARRIVED_AT_ARTIST' && 'Confirm Pickup from Artist'}
                            {delivery.step === 'PICKED_UP' && 'Start Delivery to Buyer'}
                            {delivery.step === 'IN_TRANSIT' && 'Arrived at Buyer Location'}
                            {delivery.step === 'ARRIVED_AT_BUYER' && 'Complete Delivery'}
                        </Text>
                    )}
                </TouchableOpacity>

                {/* Open Navigation */}
                <TouchableOpacity 
                    style={styles.mapsButton} 
                    onPress={() => {
                        const target = (delivery.step === 'ACCEPTED' || delivery.step === 'ARRIVED_AT_ARTIST')
                            ? delivery.artist
                            : delivery.buyer
                        openNavigation(target?.latitude, target?.longitude);
                    }} 
                    activeOpacity={0.9}
                >
                    <Ionicons name="navigate-outline" size={18} color="#BC5454"/>
                    <Text style={styles.mapsButtonText}>Open in Maps</Text>
                </TouchableOpacity>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { 
        flex: 1, 
        backgroundColor: '#F8F9FA' 
    },
    header: { 
        backgroundColor: '#BC5454', 
        paddingTop: 50, 
        paddingBottom: 20, 
        paddingHorizontal: 20 
    },
    backRow: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        marginBottom: 12 
    },
    backText: { 
        color: '#FFFFFF', 
        fontSize: 14, 
        marginLeft: 6, 
        fontWeight: '500' 
    },
    headerTitle: { 
        fontSize: 24, 
        fontWeight: 'bold', 
        color: '#FFFFFF' 
    },
    headerSubtitle: { 
        fontSize: 14, 
        color: '#FADBD8', 
        marginTop: 2 
    },
    scrollContent: { 
        padding: 18, 
        paddingBottom: 40 
    },
    paymentBadge: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        backgroundColor: '#EBF5FB', 
        padding: 12, 
        borderRadius: 8, 
        marginBottom: 16 
    },
    paymentBadgeText: { 
        color: '#2980B9', 
        fontWeight: 'bold', 
        marginLeft: 8, 
        fontSize: 14 
    },
    actionButton: { 
        height: 48, 
        borderRadius: 8, 
        justifyContent: 'center', 
        alignItems: 'center', 
        marginTop: 14 
    },
    btnRed: { 
        backgroundColor: '#BC5454' 
    },
    btnGreen: { 
        backgroundColor: '#27AE60' 
    },
    actionButtonText: { 
        color: '#FFFFFF', 
        fontSize: 16, 
        fontWeight: 'bold' 
    },
    mapsButton: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'center', 
        borderWidth: 1, 
        borderColor: '#BC5454', 
        height: 46, 
        borderRadius: 8, 
        marginTop: 10, 
        backgroundColor: '#FFFFFF' 
    },
    mapsButtonText: { 
        color: '#BC5454', 
        fontWeight: 'bold', 
        marginLeft: 6, 
        fontSize: 14 
    },
    centerContainer: { 
        flex: 1, 
        justifyContent: 'center', 
        alignItems: 'center', 
        padding: 20 
    },
    loadingText: { 
        marginTop: 10, 
        color: '#7F8C8D', 
        fontSize: 14 
    },
    errorText: { 
        color: '#7F8C8D', 
        fontSize: 16, 
        marginBottom: 12 
    },
    backButtonSimple: { 
        backgroundColor: '#BC5454', 
        paddingHorizontal: 16, 
        paddingVertical: 10, 
        borderRadius: 8 
    },
    backButtonSimpleText: { 
        color: '#FFFFFF', 
        fontWeight: 'bold' 
    }
});