using Buyer.Application.Features.Shared;
using Xunit;

namespace Buyer.Tests.Shared
{
    public class SilaProductPredictionTests
    {
        [Theory]
        [InlineData("Bombay Sapphire 375 ml", "Beverage", "Spirits")]
        [InlineData("Don Julio Anejo 750ml", "Beverage", "Spirits")]
        [InlineData("Amstel Light Bottle 355ml Netherlands", "Beverage", "Beer & Cider")]
        [InlineData("Moet & Chandon Champagne", "Beverage", "Champagne & Sparkling")]
        [InlineData("Cohiba Cigar Robusto", "Tobacco", "Cigars")]
        [InlineData("Oil - Clear liquid Frying Oil", "Food", "Oils, Sauces & Spices")]
        [InlineData("Coconut Tender Srilankka", "Food", "Fruit & Vegetables")]
        [InlineData("Gloves Powder Free Vinyl Large - 100 Pie", "General", "Consumables & Supplies")]
        [InlineData("Cream Charger 50'ss", "General", "Consumables & Supplies")]
        [InlineData("Cocoa Butter 1kg", "Food", "Chocolate & Dessert")]
        [InlineData("Grappa Nonino 700ml", "Beverage", "Spirits")]
        [InlineData("Mushroom White Fresh", "Food", "Fruit & Vegetables")]
        [InlineData("Thermo Fire fuel paste", "General", "Consumables & Supplies")]
        [InlineData("Jack Daniel Glass Bottles 120x50ml", "Beverage", "Spirits")]
        [InlineData("MSC Scallops (Jakobsmuscheln) 10/20", "Food", "Seafood")]
        [InlineData("Water Dispenser 7l", "General", "Consumables & Supplies")]
        [InlineData("Candles 22x240mm champagne 8h 50pcs", "General", "Consumables & Supplies")]
        [InlineData("1", "General", "General")]
        public void PredictsCategoryAndTypeFromTheName(string name, string category, string type)
        {
            (string actualCategory, string actualType) = SilaProductClassifier.Predict(name, null);
            Assert.Equal(category, actualCategory);
            Assert.Equal(type, actualType);
        }
    }
}
