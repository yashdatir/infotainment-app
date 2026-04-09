// Bike Infotainment System - Phase 3 (Turn-by-turn mock + Calls + Weather)

import React, { useEffect, useRef, useState } from "react";
import { View, Text, TouchableOpacity, Linking } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import MapView, { Marker, Polyline, Region } from "react-native-maps";
import { Audio } from "expo-av";

// ---------- Navigation Types ----------
type RootTabParamList = {
  Dashboard: undefined;
  Music: undefined;
  Nav: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

// ---------- Dashboard (Ride Tracking + Weather) ----------
const DashboardScreen: React.FC = () => {
  const [speed, setSpeed] = useState<string>("0");
  const [distance, setDistance] = useState<number>(0);
  const [weather, setWeather] = useState<string>("--");
  const [lastLocation, setLastLocation] = useState<Location.LocationObjectCoords | null>(null);

  useEffect(() => {
    let subscription: Location.LocationSubscription;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 1 },
        async (loc) => {
          const spd = loc.coords.speed ? loc.coords.speed * 3.6 : 0;
          setSpeed(spd.toFixed(1));

          // distance
          if (lastLocation) {
            const dx = loc.coords.latitude - lastLocation.latitude;
            const dy = loc.coords.longitude - lastLocation.longitude;
            const dist = Math.sqrt(dx * dx + dy * dy) * 111139;
            setDistance((prev) => prev + dist);
          }

          setLastLocation(loc.coords);

          // weather (Open-Meteo free API)
          try {
            const res = await fetch(
              `https://api.open-meteo.com/v1/forecast?latitude=${loc.coords.latitude}&longitude=${loc.coords.longitude}&current_weather=true`
            );
            const data = await res.json();
            setWeather(`${data.current_weather.temperature}°C`);
          } catch {}
        }
      );
    })();

    return () => subscription?.remove();
  }, [lastLocation]);

  return (
    <View style={{ flex: 1, backgroundColor: "#000", justifyContent: "center", alignItems: "center" }}>
      <Text style={{ color: "#0f0", fontSize: 30 }}>Speed</Text>
      <Text style={{ color: "#fff", fontSize: 80 }}>{speed} km/h</Text>
      <Text style={{ color: "#aaa", marginTop: 10 }}>Distance: {(distance / 1000).toFixed(2)} km</Text>
      <Text style={{ color: "#0af", marginTop: 10 }}>Weather: {weather}</Text>
    </View>
  );
};

// ---------- Navigation (Route + Turn-by-turn mock) ----------
type Coords = { latitude: number; longitude: number };

const NavigationScreen: React.FC = () => {
  const [location, setLocation] = useState<Coords | null>(null);
  const [routeCoords, setRouteCoords] = useState<Coords[]>([]);
  const [nextTurn, setNextTurn] = useState<string>("Go straight");
  const mapRef = useRef<MapView | null>(null);

  useEffect(() => {
    let subscription: Location.LocationSubscription;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 1 },
        (loc) => {
          const coords = {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          };

          setLocation(coords);
          setRouteCoords((prev) => [...prev, coords]);

          // simple turn simulation
          if (routeCoords.length % 5 === 0) {
            setNextTurn("Turn Left");
          } else if (routeCoords.length % 7 === 0) {
            setNextTurn("Turn Right");
          } else {
            setNextTurn("Go straight");
          }

          mapRef.current?.animateToRegion({
            ...coords,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          });
        }
      );
    })();

    return () => subscription?.remove();
  }, [routeCoords]);

  if (!location) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#000" }}>
        <Text style={{ color: "#fff" }}>Loading Map...</Text>
      </View>
    );
  }

  const region: Region = {
    latitude: location.latitude,
    longitude: location.longitude,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  };

  return (
    <View style={{ flex: 1 }}>
      <MapView ref={mapRef} style={{ flex: 1 }} initialRegion={region} showsUserLocation>
        <Marker coordinate={location} />
        <Polyline coordinates={routeCoords} strokeWidth={4} strokeColor="#0f0" />
      </MapView>

      <View style={{ position: "absolute", bottom: 20, left: 20, right: 20, backgroundColor: "#000", padding: 15, borderRadius: 10 }}>
        <Text style={{ color: "#fff", fontSize: 18 }}>Next: {nextTurn}</Text>
      </View>
    </View>
  );
};

// ---------- Music ----------
const MusicScreen: React.FC = () => {
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const playSound = async () => {
    try {
      if (sound) await sound.unloadAsync();

      const { sound: newSound } = await Audio.Sound.createAsync(
        require("../assets/music/audio.mp3")
      );

      setSound(newSound);
      await newSound.playAsync();
      setIsPlaying(true);
    } catch (e) {
      console.error(e);
    }
  };

  const stopSound = async () => {
    try {
      if (sound) {
        await sound.stopAsync();
        setIsPlaying(false);
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#111", justifyContent: "center", alignItems: "center" }}>
      <Text style={{ color: "#fff", fontSize: 24 }}>Music</Text>
      <TouchableOpacity onPress={isPlaying ? stopSound : playSound} style={{ marginTop: 20 }}>
        <Ionicons name={isPlaying ? "pause-circle" : "play-circle"} size={80} color="#0f0" />
      </TouchableOpacity>
    </View>
  );
};

// ---------- Settings (Calls + Info) ----------
const SettingsScreen: React.FC = () => {
  const makeCall = () => {
    Linking.openURL("tel:1234567890");
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#000", justifyContent: "center", alignItems: "center" }}>
      <Text style={{ color: "#fff", fontSize: 24 }}>Settings</Text>

      <TouchableOpacity onPress={makeCall} style={{ marginTop: 20 }}>
        <Ionicons name="call" size={50} color="#0f0" />
        <Text style={{ color: "#fff", marginTop: 5 }}>Call</Text>
      </TouchableOpacity>

      <Text style={{ color: "#aaa", marginTop: 20 }}>Phase 3 Active</Text>
    </View>
  );
};

// ---------- Main App ----------
export default function App() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: { backgroundColor: "#000", height: 70, marginBottom: 50 },
        tabBarActiveTintColor: "#0f0",
        tabBarInactiveTintColor: "#888",
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = "settings";

          if (route.name === "Dashboard") iconName = "speedometer";
          else if (route.name === "Music") iconName = "musical-notes";
          else if (route.name === "Nav") iconName = "navigate";
          else if (route.name === "Settings") iconName = "settings";

          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Music" component={MusicScreen} />
      <Tab.Screen name="Nav" component={NavigationScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

// ---------- Phase 3 Implemented ----------
// ✅ Weather (live)
// ✅ Turn-by-turn (basic simulation)
// ✅ Call feature (native dialer)
// ⏳ Next: Real navigation APIs + Bluetooth + voice assistant
