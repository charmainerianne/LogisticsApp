from django.shortcuts import render
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from .models import Order, RiderProfile
from .serializers import OrderSerializer, RiderProfileSerializer

# Create your views here.
@api_view(['GET'])
def get_pending_orders(requests):
    """ Fetch all pending order requests """
    orders = Order.objects.filter(status='PENDING').order_by('-created_at')
    serializer = OrderSerializer(orders, many=True)
    return Response(serializer.data)

@api_view(['POST'])
def accept_order(request, order_id):
    """ Accept order request """
    try:
        order = Order.objects.get(id=order_id, status='PENDING')
        order.status = 'ACCEPTED'
        # Pwede mag add rider logic ari, if naa
        order.save()
        return Response({'message': 'Order accepted successfully!', 'order_id': order_id}, status=status.HTTP_200_OK)
    except Order.DoesNotExist:
        return Response({'error': 'Order not found or already accepted.'}, status=status.HTTP_404_NOT_FOUND)

@api_view(['POST'])
def update_rider_location(request):
    """ Update rider GPS location """
    try:
        rider_id = request.data.get('rider_id')
        latitude = request.data.get('latitude')
        longitude = request.data.get('longitude')

        if latitude is None or longitude is None:
            return Response(
                {"error": "Latitude and longitude are required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        rider = RiderProfile.objects.get(id=rider_id)
        rider.current_latitude = latitude
        rider.current_longitude = longitude
        rider.save()

        return Response({'message': 'Location updated'}, status=status.HTTP_200_OK)

    except Order.DoesNotExist:
        return Response({'error': 'Rider not found.'}, status=status.HTTP_404_NOT_FOUND)

    except Exception as e:
        return Response({'error':str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
@api_view(['POST'])
def update_order_status(request, order_id):
    """ Update order status """
    try:
        order = Order.objects.get(id=order_id)

        new_status = request.data.get('status') or request.data.get('next_status')

        if not new_status:
            return Response(
                {'error': 'Invalid status provided.'}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        order.status = new_status
        order.save()
        
        return Response({
            'message': f'Order status updated to {new_status}', 'status': order.status},
            status=status.HTTP_200_OK
        )
    
    except Order.DoesNotExist:
        return Response({'error', 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
def get_active_delivery(request):
    """
    Fetches the recent orders handled by the rider.
    Statuses: ACCEPTED, ARRIVED_AT_FIRST, PICKED_UP, IN_TRANSIT, ARRIVED_AT_BUYER
    """
    active_statuses = [
        'ACCEPTED',
        'ARRIVED_AT_ARTIST',
        'PICKED_UP',
        'IN_TRANSIT',
        'ARRIVED_AT_BUYER'
    ]

    # Get order that is active
    order = Order.objects.filter(status__in=active_statuses).order_by('-id').first()

    if not order:
        return Response(None, status=status.HTTP_200_OK)

    # Retrieve artist name (purpose para di mag crash since ala pay connection sa main app)
    artist_id = getattr(order, 'artist_id', getattr(order, 'artistId', None))
    artist_name = getattr(order, 'artist_name', None) or (f"Artist #{artist_id}" if artist_id else "No Name")

    buyer_id = getattr(order, 'buyer_id', getattr(order, 'buyerId', getattr(order, 'id', 'Customer')))
    buyer_name = getattr(order, 'buyer_name', None) or f"Customer {buyer_id}"

    # Return order structure with buyer and artist details
    data ={
        "id": order.id,
        "step": order.status,
        "paymentMethod": getattr(order, 'payment_method', 'COD'),
        "buyer": {
            "name": f"Buyer #{buyer_name}",
            "phone": getattr(order, 'buyer_phone', 'N/A'),
            "address": getattr(order, 'address', getattr(order, 'delivery_address', 'Customer Delivery Address')),
            "instructions": getattr(order, 'instructions', 'Handle with care.'),
            "latitude": float(getattr(order, 'buyer_lat', getattr(order, 'delivery_latitude', 10.3200))),
            "longitude": float(getattr(order, 'buyer_lng', getattr(order, 'delivery_longitude', 123.9000))),
        },
        "artist": {
            "name": str(artist_name),
            "phone": getattr(order, 'artist_phone', 'N/A'),
            "address": getattr(order, 'pickup_address', getattr(order, 'artist_address', 'N/A')),
            "latitude": float(getattr(order, 'artist_lat', getattr(order, 'pickup_latitude', 10.3157 ))),
            "longitude": float(getattr(order, 'artist_lng', getattr(order, 'pickup_longitude', 123.8854))),
        },
        "items": [
            {
                "name": getattr(order, 'item_name', "Artwork Item"), 
                "quantity": int(getattr(order,'item_count', getattr(order, 'itemCount', 1)))
            }
        ]
    }
    return Response(data, status=status.HTTP_200_OK)