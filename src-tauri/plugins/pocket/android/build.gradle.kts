plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "fr.cassar.pocket"
    compileSdk = 36

    defaultConfig {
        minSdk = 24
        consumerProguardFiles("consumer-rules.pro")
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
    kotlinOptions {
        jvmTarget = "1.8"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.9.0")
    // Podomètre gardé sur le téléphone, sans compte.
    implementation("com.google.android.gms:play-services-fitness:21.2.0")
    implementation("androidx.work:work-runtime-ktx:2.10.5")
    implementation(project(":tauri-android"))
}
