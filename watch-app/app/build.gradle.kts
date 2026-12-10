// ?꾩슜 ?뚯튂 ??W2): ?뚯튂 ?щ컯??Health Services ?대룞 紐⑤뱶濡??쎌뼱 1珥덈쭏??Supabase Realtime(REST)濡?蹂대궦??
// Supabase 二쇱냼쨌怨듦컻???ㅻ뒗 寃뚯엫怨?媛숈? ../../.env ?먯꽌 ?쎈뒗??怨듦컻??媛믩쭔. secret ?ㅻ뒗 ?덈? ?ｌ? ?딆쓬).
import java.util.Properties

plugins { id("com.android.application") }

val env = Properties().apply {
    val f = rootProject.file("../.env")
    if (f.exists()) f.readLines().filter { "=" in it && !it.startsWith("#") }.forEach {
        val (k, v) = it.split("=", limit = 2); setProperty(k.trim(), v.trim())
    }
}

android {
    namespace = "run.treadmill.watch"
    compileSdk = 36
    defaultConfig {
        applicationId = "run.treadmill.watch"
        minSdk = 30 // Wear OS 3
        targetSdk = 36
        versionCode = 1
        versionName = "0.1"
        buildConfigField("String", "SUPABASE_URL", "\"${env.getProperty("VITE_SUPABASE_URL", "")}\"")
        buildConfigField("String", "SUPABASE_KEY", "\"${env.getProperty("VITE_SUPABASE_PUBLISHABLE_KEY", "")}\"")
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.health:health-services-client:1.1.0")
    implementation("androidx.concurrent:concurrent-futures-ktx:1.3.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-guava:1.10.2")
    testImplementation("junit:junit:4.13.2")
}
