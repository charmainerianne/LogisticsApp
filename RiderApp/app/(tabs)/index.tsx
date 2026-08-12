import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Platform, StatusBar, Alert, Modal, Dimensions, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { updateRiderLocationApi } from '../../services/api';
import { updateOrderStatusApi } from '../../services/api';

const { width, height } = Dimensions.get('window');

interface ActiveOrder {
  id: number | string;
  buyerId: string;
  address: string;
  status: 'ACCEPTED' | 'IN_TRANSIT' | 'DELIVERED';
}

export default function HomeScreen() {
  // Time Clock State
  const [isClockedIn, setIsClockedIn] = useState(true);
  const [startTime, setStartTime] = useState<string | null>("00:00 PHT");
  const [endTime, setEndTime] = useState<string | null>(null);
  const [secondsElapsed, setSecondsElapsed] = useState(0);

  // Live map
  const [showMap, setShowMap] = useState(false);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const mapRef = useRef<MapView | null>(null);
  const locationSubscriptionRef = useRef<Location.LocationSubscription | null>(null);
  const [addressName, setAddressName] = useState<string>('Fetching address...');

  // Orders
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Effect to handle the timer
  useEffect(() => {
    let interval: any;
    if (isClockedIn) {
      interval = setInterval(() => {
        setSecondsElapsed((prevSec) => prevSec + 1);
      }, 1000);
    } else {
      setSecondsElapsed(0);
    }
    return () => clearInterval(interval);
  }, [isClockedIn]);

  // Cleaned map
  useEffect(() => {
    return () => {
      if (locationSubscriptionRef.current) {
        locationSubscriptionRef.current.remove();
      }
    }
  }, []);

  const formatTimer = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
    const mins = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
    const secs = (totalSeconds % 60).toString().padStart(2, '0');
    return `${hrs}:${mins}:${secs}`;
  };

  const handleClockToggle = () => {
    // Logic for clocking in
    const now = new Date();
    const formattedTime = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Manila'
    });

    if (!isClockedIn) {
      setStartTime(formattedTime);
      setEndTime(null);
      setIsClockedIn(true);
    } else {
      // Logic for clocking out
      Alert.alert('Clock Out', 'Are you sure you want to clock out for today?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clock Out', 
          style: 'destructive', 
          onPress: () => {
            setEndTime(formattedTime); 
            setIsClockedIn(false);
          } 
        }
      ]);
    }
  };

  // GPS tracker handler
  const handleLocationPress = async () => {
    // Check permission and get location
    let { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Please enable location services to access the map.');
      return;
    }

    // Show map modal
    setShowMap(true);

    try {
      // Get the postion
      let currentLoc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation(currentLoc);

      // Coordinates into place name
      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude: currentLoc.coords.latitude,
        longitude: currentLoc.coords.longitude,
      });

      if (reverseGeocode.length > 0) {
        const place = reverseGeocode[0];
        // Format to current location name
        const formattedAddress = [place.streetNumber, place.street || place.name, place.city]
          .filter(Boolean)
          .join(' ');

          setAddressName(formattedAddress || `${place.city || 'Cebu'}, Philippines`)
      }

      // Clear any previous watchers before new one
      if (locationSubscriptionRef.current) {
        locationSubscriptionRef.current.remove();
      }

      // Begin active watcher
      locationSubscriptionRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 3000,
          distanceInterval: 5,
        },
        async (newLocation) => {
          setLocation(newLocation);
          mapRef.current?.animateToRegion({
            latitude: newLocation.coords.latitude,
            longitude: newLocation.coords.longitude,
            latitudeDelta: 0.005,
            longitudeDelta: 0.005,
          }, 1000);

          // Update place name according on movement
          try {
            await updateRiderLocationApi(
              1, 
              newLocation.coords.latitude, 
              newLocation.coords.longitude
            );
          } catch (apiErr) {
            console.log('Django location sync error:', apiErr);
          }

          try {
            const updatedGeocode = await Location.reverseGeocodeAsync({
              latitude: newLocation.coords.latitude,
              longitude: newLocation.coords.longitude,
            });
            if (updatedGeocode.length > 0) {
              const place = updatedGeocode[0];
              const formatted = [place.streetNumber, place.street || place.name, place.city]
                .filter(Boolean)
                .join(' ');
              setAddressName(formatted || `${place.city || 'Cebu'}, Philippines`);
            }
          } catch (e) {
            console.log('Geocoding update error', e);
          }
        }
      );

    } catch (error) {
      console.error("GPS Tracking Initialization Error", error);
    }
  };

  const closeMapModal = () => {
    setShowMap(false);
    if (locationSubscriptionRef.current) {
      locationSubscriptionRef.current.remove();
    }
  };

  const handleUpdateStatus = async (nextStatus: 'IN_TRANSIT' | 'DELIVERED') => {
    if (!activeOrder) return;

    setUpdatingStatus(true);
    const result = await updateOrderStatusApi(activeOrder.id, nextStatus);

    if (result) {
      if (nextStatus === 'DELIVERED') {
        // Clear active order
        setActiveOrder(null);
        Alert.alert('delivery Completed!', 'Order has been delivered and recorded in History.');
      } else {
        // Update active order
        setActiveOrder((prev) => prev ? { ...prev, status: nextStatus } : null);
      }
    }
    setUpdatingStatus(false);
  };
  
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#BC5454" />

      {/* Heading */}
      <View style={styles.headerBanner}>
        <Text style={styles.headerTitle}>Welcome, Alex Rodriguez!</Text>
        <Text style={styles.headerSubtitle}>Rider Portal</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Time Clock */}
        <View style={styles.clockCard}>
          <View style={styles.clockHeaderRow}>
            <View style={styles.row}>
              <Ionicons name="time-outline" size={20} color="#BC5454" style={{ marginRight: 6 }}/>
              <Text style={styles.clockCardTitle}>Time Clock</Text>
            </View>
            <View style={[styles.statusBadge, isClockedIn ? styles.badgeIn : styles.badgeOut]}>
              <Text style={[styles.badgeText, isClockedIn ? styles.textIn : styles.textOut]}>
                {isClockedIn ? 'Clocked In' : 'Clocked Out'}
              </Text>
            </View>
          </View>

          <View style={styles.timeInRow}>
            {startTime && (
              <Text style={styles.startedText}> Started at: <Text style={{ fontWeight: '600' }}>{startTime}</Text></Text>
            )}

            {!isClockedIn && endTime && (
              <Text style={styles.startedText}> | Ended at: <Text style={{ fontWeight: '600' }}>{endTime}</Text></Text>
            )}
          </View>

          <Text style={styles.timerDigits}>
            {isClockedIn ? formatTimer(secondsElapsed) : '00:00:00'}
          </Text>

          <TouchableOpacity 
            style={[styles.clockButton, isClockedIn ? styles.buttonOut : styles.buttonIn]}
            onPress={handleClockToggle}
            activeOpacity={0.8}>
              <Text style={styles.clockButtonText}>{isClockedIn ? 'Clock Out' : 'Clock In'}</Text>
          </TouchableOpacity>
        </View>

        {/* Metrics */}
        <View style={styles.metricsRow}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Today's Deliveries</Text>
            <Text style={styles.metricNumber}>0</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Pending Orders</Text>
            <Text style={styles.metricNumber}>0</Text>
          </View>
        </View>

        {/* Active deliveries */}
        <Text style={styles.sectionHeading}>Active Deliveries</Text>

        <View style={styles.deliveryCard}>
          <Text style={styles.customerName}>Sarah Johnson</Text>
          <View style={styles.detailRow}>
            <Ionicons name="location-outline" size={16} color="#7F8CBD" style={{ marginRight: 6 }} />
            <Text style={styles.detailText}>123 Sikatuna, Cebu City</Text>
          </View>
          <View style={styles.footerRow}>
            <View style={styles.row}>
              <Ionicons name="cube-outline" size={16} color="#7F8CBD" style={{ marginRight: 6 }} />
              <Text style={styles.detailText}>3 items</Text>
            </View>
            <View style={[styles.paymentBadge, { backgroundColor: '#E8F8F5' }]}>
              <Text style={{ color: '#2ECC71', fontSize: 11, fontWeight: 'bold' }}>COD</Text>
            </View>
          </View>
        </View>

        <View style={styles.deliveryCard}>
          <Text style={styles.customerName}>John Smith</Text>
          <View style={styles.detailRow}>
            <Ionicons name="location-outline" size={16} color="#7F8CBD" style={{ marginRight: 6 }} />
            <Text style={styles.detailText}>123 Maxilom, Cebu City</Text>
          </View>
          <View style={styles.footerRow}>
            <View style={styles.row}>
              <Ionicons name="cube-outline" size={16} color="#7F8CBD" style={{ marginRight: 6 }} />
              <Text style={styles.detailText}>2 items</Text>
            </View>
            <View style={[styles.paymentBadge, { backgroundColor: '#EBF5FB' }]}>
              <Text style={{ color: '#3498DB', fontSize: 11, fontWeight: 'bold' }}>GCASH</Text>
            </View>
            <View style={styles.attemptRow}>
              <Ionicons name="alert-circle-outline" size={14} color="#E67E22" style={{ marginRight: 4 }} />
              <Text style={styles.attemptText}>Attempt 2/3</Text>
            </View>
          </View>
        </View>

        {/* Geolocation Tracker */}
        <TouchableOpacity style={styles.locationCard} onPress={handleLocationPress} activeOpacity={0.9}>
          <View style={styles.row}>
            <Ionicons name="location" size={24} color="#BC5454" style={{ marginRight: 12 }} />
            <View>
              <Text style={styles.locationTitle}>Current Location</Text>
              <Text style={styles.locationSubtitle}>Location services active</Text>
            </View>
          </View>
        </TouchableOpacity>

      </ScrollView>

      <Modal visible={showMap} animationType="slide" transparent={true} onRequestClose={closeMapModal}>
        <View style={styles.mapContainer}>
          <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF"/>

          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={closeMapModal} style={styles.closeBtn} activeOpacity={0.7} hitSlop={{ top:10, bottom:10, left:10, right:10 }}>
              <Ionicons name="arrow-back" size={24} color="#333333"/>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Live Delivery Tracker</Text>
            <View style={{ width: 40 }}/>
          </View>

          {location ? (
            <MapView
              ref={mapRef}
              style={styles.map}
              provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
              initialRegion={{
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
                latitudeDelta: 0.005,
                longitudeDelta: 0.005,
              }}
              showsUserLocation={false}
              showsCompass={true}
              showsMyLocationButton={true}
            >
              {/* Vehicle Pin */}
              <Marker coordinate={{
                  latitude: location.coords.latitude,
                  longitude: location.coords.longitude
                }}
                title="Current Location"
                description={addressName}
              >
                {/* Vehicle Marker Icon*/}
                <View style={styles.markerContainer}>
                  <Ionicons name="bicycle" size={26} color="#FFFFFF"/>
                </View>
              </Marker>
            </MapView>
          ) : (
            <View style={styles.mapLoaderContainer}>
              <ActivityIndicator size="large" color="#BC5454"/>
              <Text style={styles.loaderText}>Locking GPS Coordinates...</Text>
            </View>
          )}

          {/* Floating button */}
          {location && MapView && (
            <TouchableOpacity
              style={styles.recenterFloatingBtn}
              onPress={() => {
                mapRef.current?.animateToRegion({
                  latitude: location.coords.latitude,
                  longitude: location.coords.longitude,
                  latitudeDelta: 0.005,
                  longitudeDelta: 0.005,
                }, 800);
              }}
              activeOpacity={0.8}  
              >
                <Ionicons name="location" size={22} color="#BC5454"/>
            </TouchableOpacity>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9F9FB' },
  row: { flexDirection: 'row', alignItems: 'center' },
  headerBanner: { backgroundColor: '#BC5454', paddingTop: 50, paddingBottom: 20, paddingHorizontal: 24 },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF' },
  headerSubtitle: { fontSize: 13, color: '#F5EFEB', marginTop: 2 },
  scrollContainer: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 30 },
  clockCard: { backgroundColor: '#FFFDF6', borderWidth: 1, borderColor: '#FADBD8', borderRadius: 12, padding: 16, marginBottom: 16 },
  clockHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  clockCardTitle: { fontSize: 16, fontWeight: 'bold', color: '#BC5454' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeIn: { backgroundColor: '#E8F8F5' },
  badgeOut: { backgroundColor: '#EAECEE' },
  badgeText: { fontSize: 12, fontWeight: 'bold' },
  textIn: { color: '#2ECC71' },
  textOut: { color: '#7F8C8D' },
  startedText: { fontSize: 13, color: '#5D6D7E', marginBottom: 6 },
  timeInRow: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 },
  timerDigits: { fontSize: 36, fontWeight: 'bold', color: '#BC5454', textAlign: 'center', marginVertical: 12, letterSpacing: 1 },
  clockButton: { height: 44, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginTop: 4 },
  buttonIn: { backgroundColor: '#BC5454' },
  buttonOut: { backgroundColor: '#7F8C8D' },
  clockButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  metricCard: { backgroundColor: '#F8F9FA', borderRadius: 10, padding: 16, width: '48%', borderWidth: 1, borderColor: '#EAEDED' },
  metricLabel: { fontSize: 13, color: '#7F8C8D', marginBottom: 6 },
  metricNumber: { fontSize: 28, fontWeight: 'bold', color: '#BC5454' },
  sectionHeading: { fontSize: 16, fontWeight: 'bold', color: '#BC5454', marginBottom: 12 },
  deliveryCard: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#F2F3F4' },
  customerName: { fontSize: 16, fontWeight: 'bold', color: '#BC5454', marginBottom: 8 },
  detailRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  detailText: { fontSize: 14, color: '#34495E' },
  footerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  paymentBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, marginLeft: 12 },
  attemptRow: { flexDirection: 'row', alignItems: 'center', marginLeft: 'auto' },
  attemptText: { color: '#E67E22', fontSize: 12, fontWeight: '600' },
  locationCard: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 16, marginTop: 8, borderWidth: 1, borderColor: '#F2F3F4', elevation: 1 },
  locationTitle: { fontSize: 15, fontWeight: 'bold', color: '#BC5454' },
  locationSubtitle: { fontSize: 13, color: '#7F8C8D', marginTop: 2 },

  mapContainer: {flex: 1, backgroundColor: '#FFFFFF' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 50 : 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE'
  },
  closeBtn: { padding: 4},
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#333333' },
  map: { width: width, height: height -100 },
  mapLoaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF' },
  loaderText: { marginTop: 12, fontSize: 15, color: '#7F8C8D', fontWeight: '500' },
  markerContainer: {
    backgroundColor: '#BC5454',
    padding: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.5,
  },
  recenterFloatingBtn: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    backgroundColor: '#FFFFFF',
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width:0, height:2 },
    shadowOpacity: 0.25,
    shadowRadius: 4
  }
});