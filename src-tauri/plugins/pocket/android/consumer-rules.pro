# WorkManager crée sa base par réflexion : sans ces règles, la version publiée
# (code réduit par R8) s'arrête au lancement.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class fr.cassar.pocket.PocketWatch { <init>(...); }
