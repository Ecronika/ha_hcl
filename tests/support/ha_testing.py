"""Test helpers of Home Assistant from the package that matches the installed
version: pytest-homeassistant (Home Assistant 2026.11 and later) or the
deprecated pytest-homeassistant-custom-component (up to 2026.10)."""
try:
    from pytest_homeassistant import common
except ImportError:  # Home Assistant before 2026.11
    from pytest_homeassistant_custom_component import common

MockConfigEntry = common.MockConfigEntry
MockModule = common.MockModule
MockPlatform = common.MockPlatform
async_fire_time_changed = common.async_fire_time_changed
async_mock_service = common.async_mock_service
mock_integration = common.mock_integration
mock_platform = common.mock_platform
mock_restore_cache = common.mock_restore_cache
mock_restore_cache_with_extra_data = common.mock_restore_cache_with_extra_data
