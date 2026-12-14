class ApiConfig {
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://wearewines.onrender.com/',
    // defaultValue: 'http://192.168.1.106:8000/',
  );
  static const String currencyCode = String.fromEnvironment(
    'CURRENCY_CODE',
    defaultValue: 'MK',
  );
}